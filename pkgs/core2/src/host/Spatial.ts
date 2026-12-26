import type { ParamChange } from '../document/commands/clips'
import type { DelirDocument } from '../document/DelirDocument'
import type { ClipId } from '../document/schema'
import type { Point } from '../geometry/matrix'
import { getCenter, type PlacedClip } from '../geometry/SpatialIndex'
import type { SnapLine } from '../geometry/snap'
import { getHandleIds, type HandleId, transformClips } from '../geometry/transform'
import { toCanvasPoint, toCompositionPoint, type Viewport } from '../geometry/viewport'
import type { Preview } from './Preview'

/** Outline of a clip in pixels of the canvas */
export interface ClipOutline {
  clipId: ClipId
  corners: [Point, Point, Point, Point]
  handles: { id: HandleId; position: Point }[]
}

const HANDLE_RADIUS = 8
const ROTATE_HANDLE_DISTANCE = 24
const SNAP_DISTANCE = 6
/** Fingers and pens move a little even when the user doesn't mean to drag */
const DRAG_DISTANCES: Record<string, number> = { mouse: 3 }
const DEFAULT_DRAG_DISTANCE = 8

/** Parameters that each handle changes */
const HANDLE_PARAMS: Record<string, string[]> = { move: ['x', 'y'], rotate: ['rotate'] }

/** Answers where things are on the shown frame. All points are in pixels of the canvas. */
export class Spatial {
  constructor(
    private readonly document: DelirDocument,
    private readonly preview: Preview,
  ) {}

  /** The frontmost clip at the point */
  public clipAt(point: Point, viewport: Viewport): ClipId | null {
    return this.preview.getScene()?.index.findAt(toCompositionPoint(viewport, point))?.clipId ?? null
  }

  /** Clips that overlap the rectangle between two points */
  public clipsBetween(from: Point, to: Point, viewport: Viewport): ClipId[] {
    const [begin, end] = [from, to].map((point) => toCompositionPoint(viewport, point))
    return (
      this.preview
        .getScene()
        ?.index.findBetween(begin, end)
        .map(({ clipId }) => clipId) ?? []
    )
  }

  /** The handle at the point. A handle is shown only when one clip is selected. */
  public handleAt(point: Point, clipIds: readonly ClipId[], viewport: Viewport): HandleId | null {
    const handles = this.outlinesOf(clipIds, viewport).flatMap(({ handles }) => handles)
    const hit = handles.find(({ position }) => Math.hypot(position.x - point.x, position.y - point.y) <= HANDLE_RADIUS)
    return hit?.id ?? null
  }

  public outlinesOf(clipIds: readonly ClipId[], viewport: Viewport): ClipOutline[] {
    const shown = this.preview.getScene()
    if (!shown) return []
    const placed = shown.index.clips.filter(({ clipId }) => clipIds.includes(clipId))
    return placed.map((clip) => ({
      clipId: clip.clipId,
      corners: clip.corners.map((corner) => toCanvasPoint(viewport, corner)) as ClipOutline['corners'],
      handles: placed.length === 1 ? this.getHandles(clip, viewport) : [],
    }))
  }

  /**
   * Calculate the values after dragging a handle from a point to another, without changing anything.
   * The document must not contain the result of the same drag.
   */
  public transform(input: {
    clipIds: readonly ClipId[]
    handle: HandleId
    from: Point
    to: Point
    viewport: Viewport
    snap: boolean
    isConstrained: boolean
  }): { changes: ParamChange[]; snapLines: SnapLine[] } {
    const shown = this.preview.getOriginalScene()
    if (!shown) return { changes: [], snapLines: [] }

    const { clipIds, handle, from, to, viewport, snap, isConstrained } = input
    const { changes, snapLines } = transformClips(shown.scene, shown.index, {
      clipIds,
      handle,
      from: toCompositionPoint(viewport, from),
      to: toCompositionPoint(viewport, to),
      snapDistance: snap ? SNAP_DISTANCE / viewport.scale : 0,
      isConstrained,
    })
    return {
      changes: changes.filter(({ clipId, paramName }) => !this.hasExpression(clipId, paramName)),
      snapLines: snapLines.map(({ axis, position }) => ({
        axis,
        position: toCanvasPoint(viewport, { x: position, y: position })[axis],
      })),
    }
  }

  /** Whether a press moved enough to be a drag */
  public isDrag(from: Point, to: Point, pointerType: string): boolean {
    return Math.hypot(to.x - from.x, to.y - from.y) > (DRAG_DISTANCES[pointerType] ?? DEFAULT_DRAG_DISTANCE)
  }

  /** Listen to changes of what the other methods answer */
  public subscribe(listener: () => void): () => void {
    return this.preview.subscribeScene(listener)
  }

  private getHandles(clip: PlacedClip, viewport: Viewport): ClipOutline['handles'] {
    const corners = clip.corners.map((corner) => toCanvasPoint(viewport, corner))
    return getHandleIds(this.preview.getScene()!.scene, clip.clipId).flatMap((id): ClipOutline['handles'] => {
      if (id === 'move') return []
      // The original value can't be known from a dragged result of an expression
      if ((HANDLE_PARAMS[id] ?? ['scale']).some((paramName) => this.hasExpression(clip.clipId, paramName))) return []
      if (id !== 'rotate') return [{ id, position: corners[Number(id.at(-1))] }]

      const top = { x: (corners[0].x + corners[1].x) / 2, y: (corners[0].y + corners[1].y) / 2 }
      const center = toCanvasPoint(viewport, getCenter(clip))
      const distance = Math.hypot(top.x - center.x, top.y - center.y) || 1
      const rate = ROTATE_HANDLE_DISTANCE / distance
      return [{ id, position: { x: top.x + (top.x - center.x) * rate, y: top.y + (top.y - center.y) * rate } }]
    })
  }

  private hasExpression(clipId: ClipId, paramName: string): boolean {
    return Object.hasOwn(this.document.get('clips', clipId)?.expressions ?? {}, paramName)
  }
}
