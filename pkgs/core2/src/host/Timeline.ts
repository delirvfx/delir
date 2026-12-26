import type { DelirDocument } from '../document/DelirDocument'
import type { ClipId } from '../document/schema'
import {
  createMarks,
  framesToPixels,
  moveClips,
  pixelsToFrames,
  resizeClips,
  type TimelineView,
} from '../geometry/timeline'

/** Calculations about positions on the timeline */
export class Timeline {
  public readonly framesToPixels = framesToPixels
  public readonly pixelsToFrames = pixelsToFrames
  public readonly createMarks = createMarks

  constructor(private readonly document: DelirDocument) {}

  /** Placements after dragging clips so that the base clip begins at the position */
  public moveClips(view: TimelineView, clipIds: readonly ClipId[], base: { baseClipId: ClipId; left: number }) {
    return moveClips(view, this.getClips(clipIds), base)
  }

  /** Placements after dragging an edge of the base clip */
  public resizeClips(
    view: TimelineView,
    clipIds: readonly ClipId[],
    base: { baseClipId: ClipId; left: number; width: number },
  ) {
    return resizeClips(view, this.getClips(clipIds), base)
  }

  private getClips(clipIds: readonly ClipId[]) {
    return clipIds.flatMap((id) => this.document.get('clips', id) ?? [])
  }
}
