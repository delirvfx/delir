import type { Delir } from '@delirvfx/core2'
import type { ClipId, ParamChange } from '@delirvfx/core2/document'
import type { HandleId, Point, SnapLine, Viewport } from '@delirvfx/core2/geometry'
import type { Selection } from '../Selection'
import type { PointerInput, Tool, ToolOverlay } from './Tool'

type DragState =
  | { mode: 'idle' }
  /** Pressed, but not moved enough to be a drag */
  | { mode: 'pending'; from: Point; handle: HandleId | null }
  | { mode: 'transform'; from: Point; handle: HandleId; changes: ParamChange[]; snapLines: SnapLine[] }
  | { mode: 'marquee'; from: Point; to: Point; selectedIds: readonly ClipId[] }

const CURSORS: Record<HandleId, string> = {
  move: 'move',
  rotate: 'grab',
  'scale-0': 'nwse-resize',
  'scale-1': 'nesw-resize',
  'scale-2': 'nwse-resize',
  'scale-3': 'nesw-resize',
}

/** Selects, moves, scales and rotates clips */
export class SelectTool implements Tool {
  private state: DragState = { mode: 'idle' }
  private hoveredHandle: HandleId | null = null

  constructor(
    private readonly delir: Delir,
    private readonly selection: Selection,
    private readonly getViewport: () => Viewport,
  ) {}

  public onPointerDown({ point, shiftKey }: PointerInput) {
    const { spatial } = this.delir
    const viewport = this.getViewport()

    let handle = spatial.handleAt(point, this.selection.getClipIds(), viewport)
    if (!handle) {
      const clipId = spatial.clipAt(point, viewport)
      this.select(clipId, shiftKey)
      handle = clipId && this.selection.getClipIds().includes(clipId) ? 'move' : null
    }
    this.state = { mode: 'pending', from: point, handle }
  }

  public onPointerMove({ point, pointerType, shiftKey, modKey }: PointerInput) {
    const { spatial, preview } = this.delir
    const viewport = this.getViewport()

    if (this.state.mode === 'idle') {
      const clipIds = this.selection.getClipIds()
      const clipId = spatial.clipAt(point, viewport)
      this.hoveredHandle =
        spatial.handleAt(point, clipIds, viewport) ?? (clipId && clipIds.includes(clipId) ? 'move' : null)
      return
    }

    if (this.state.mode === 'pending') {
      const { from, handle } = this.state
      if (!spatial.isDrag(from, point, pointerType)) return
      this.state = handle
        ? { mode: 'transform', from, handle, changes: [], snapLines: [] }
        : { mode: 'marquee', from, to: point, selectedIds: shiftKey ? this.selection.getClipIds() : [] }
    }

    if (this.state.mode === 'transform') {
      const { from, handle } = this.state
      const { changes, snapLines } = spatial.transform({
        clipIds: this.selection.getClipIds(),
        handle,
        from,
        to: point,
        viewport,
        snap: !modKey,
        isConstrained: shiftKey,
      })
      this.state = { ...this.state, changes, snapLines }
      preview.setOverrides({ params: changes })
    }

    if (this.state.mode === 'marquee') {
      const { from, selectedIds } = this.state
      this.state = { ...this.state, to: point }
      this.selection.set([...new Set([...selectedIds, ...spatial.clipsBetween(from, point, viewport)])])
    }
  }

  public onPointerUp() {
    // What was shown last is written as is, because calculating again could give another position
    if (this.state.mode === 'transform') this.delir.commands.clips.applyParamChanges(this.state.changes)
    this.cancel()
  }

  public cancel() {
    if (this.state.mode === 'transform') this.delir.preview.clearOverrides()
    this.state = { mode: 'idle' }
  }

  public getCursor(): string {
    const handle = this.state.mode === 'transform' ? this.state.handle : this.hoveredHandle
    return handle ? CURSORS[handle] : 'default'
  }

  public getOverlay(): ToolOverlay {
    return {
      marquee: this.state.mode === 'marquee' ? this.state : null,
      snapLines: this.state.mode === 'transform' ? this.state.snapLines : [],
    }
  }

  private select(clipId: ClipId | null, isAdditive: boolean) {
    if (isAdditive) {
      if (clipId) this.selection.toggle([clipId])
      return
    }
    // Pressing one of the selected clips keeps the others, so that all of them can be dragged
    if (clipId && this.selection.getClipIds().includes(clipId)) return
    this.selection.set(clipId ? [clipId] : [])
  }
}
