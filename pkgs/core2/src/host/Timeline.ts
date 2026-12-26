import { type ClipPlacement, resolveDestinations } from '../document/commands/clips'
import type { DelirDocument } from '../document/DelirDocument'
import type { ClipId, KeyframeId, LayerId } from '../document/schema'
import {
  type ClipEdge,
  createRulerTicks,
  framesToPixels,
  getClipEdge,
  getClipEdges,
  getDraggedClipIds,
  moveClips,
  pixelsToFrames,
  resizeClips,
  type SnappedMovement,
  snapFrames,
  type TimelineView,
} from '../geometry/timeline'
import type { Preview } from './Preview'

export interface TimelineDrag {
  view: TimelineView
  /** Horizontal movement of the pointer */
  pixels: number
  /** Whether to stop at the other clips, the shown frame, and both ends of the composition */
  snap: boolean
}

export interface DraggedClips {
  placements: ClipPlacement[]
  /** Frame that an edge stopped at */
  snappedFrame: number | null
}

/** Calculations about positions on the timeline. Nothing is changed by them. */
export class Timeline {
  public readonly framesToPixels = framesToPixels
  public readonly pixelsToFrames = pixelsToFrames
  public readonly createRulerTicks = createRulerTicks
  public readonly getDraggedClipIds = getDraggedClipIds

  constructor(
    private readonly document: DelirDocument,
    private readonly preview: Preview,
  ) {}

  public dragClips(clipIds: readonly ClipId[], drag: TimelineDrag): DraggedClips {
    const clips = this.getClips(clipIds)
    const { movement, snappedFrame } = this.calcMovement(drag, getClipEdges(clips), clipIds)
    return { placements: moveClips(clips, movement), snappedFrame }
  }

  /** Layers that `moveToLayer` with the same arguments moves the clips to. Empty when they stay. */
  public getDestinationLayerIds(
    clipIds: readonly ClipId[],
    destination: { baseClipId: ClipId; layerId: LayerId },
  ): ReadonlyMap<ClipId, LayerId> {
    return new Map(resolveDestinations(this.document, clipIds, destination))
  }

  /** Drag an edge of the base clip. The same edge of the other clips follows it. */
  public dragClipEdge(
    clipIds: readonly ClipId[],
    { baseClipId, edge }: { baseClipId: ClipId; edge: ClipEdge },
    drag: TimelineDrag,
  ): DraggedClips {
    const [base] = this.getClips([baseClipId])
    if (!base) return { placements: [], snappedFrame: null }
    const { movement, snappedFrame } = this.calcMovement(drag, [getClipEdge(base, edge)], clipIds)
    return { placements: resizeClips(this.getClips(clipIds), edge, movement), snappedFrame }
  }

  /** Returns the new position of the keyframe, or null when it was removed */
  public dragKeyframe(
    keyframeId: KeyframeId,
    drag: TimelineDrag,
  ): { frameOnClip: number; snappedFrame: number | null } | null {
    const keyframe = this.document.get('keyframes', keyframeId)
    if (!keyframe) return null
    const { ownerId, frameOnClip } = keyframe
    const [clip] = this.getClips([this.document.get('effects', ownerId)?.clipId ?? (ownerId as ClipId)])
    if (!clip) return null

    const { movement, snappedFrame } = this.calcMovement(drag, [clip.placedFrame + frameOnClip], [])
    return { frameOnClip: Math.max(0, frameOnClip + movement), snappedFrame }
  }

  private calcMovement(
    { view, pixels, snap }: TimelineDrag,
    edges: readonly number[],
    movingClipIds: readonly ClipId[],
  ): SnappedMovement {
    const { compositionId, seekFrame } = this.preview.getState()
    const composition = compositionId && this.document.get('compositions', compositionId)
    if (!snap || !composition) return { movement: pixelsToFrames(view, pixels), snappedFrame: null }

    const others = this.document
      .getChildIds('layers', composition.id)
      .flatMap((layerId) => this.document.getChildIds('clips', layerId))
      .filter((id) => !movingClipIds.includes(id))
    const targets = [0, composition.durationFrames, seekFrame, ...getClipEdges(this.getClips(others))]
    return snapFrames(view, pixels, edges, targets)
  }

  private getClips(clipIds: readonly ClipId[]) {
    return clipIds.flatMap((id) => this.document.get('clips', id) ?? [])
  }
}
