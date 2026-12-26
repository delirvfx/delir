import type { Clip, ClipId } from '../document/schema'
import type { ClipPlacement } from '../document/commands/clips'

/** How the time is shown on the timeline */
export interface TimelineView {
  framerate: number
  scale: number
}

export interface TimelineMark {
  frame: number
  left: number
}

const PIXELS_PER_SECOND = 30

export const framesToPixels = ({ framerate, scale }: TimelineView, frames: number) =>
  (frames / framerate) * PIXELS_PER_SECOND * scale

export const pixelsToFrames = ({ framerate, scale }: TimelineView, pixels: number) =>
  Math.round((pixels / (PIXELS_PER_SECOND * scale)) * framerate)

/** Place marks of frames so that they are apart from each other at least by the interval */
export const createMarks = (view: TimelineView, durationFrames: number, minInterval: number): TimelineMark[] => {
  const step = Math.max(1, Math.ceil(minInterval / framesToPixels(view, 1)))
  const marks: TimelineMark[] = []
  for (let frame = 0; frame < durationFrames; frame += step) marks.push({ frame, left: framesToPixels(view, frame) })
  marks.push({ frame: durationFrames, left: framesToPixels(view, durationFrames) })
  return marks
}

/** Move clips so that the base clip begins at the position */
export const moveClips = (
  view: TimelineView,
  clips: readonly Clip[],
  { baseClipId, left }: { baseClipId: ClipId; left: number },
): ClipPlacement[] => {
  const movement = pixelsToFrames(view, left) - clips.find(({ id }) => id === baseClipId)!.placedFrame
  return clips.map(({ id, placedFrame, durationFrames }) => ({
    clipId: id,
    placedFrame: placedFrame + movement,
    durationFrames,
  }))
}

/** Change the beginnings and the ends of clips by what the base clip was changed */
export const resizeClips = (
  view: TimelineView,
  clips: readonly Clip[],
  { baseClipId, left, width }: { baseClipId: ClipId; left: number; width: number },
): ClipPlacement[] => {
  const base = clips.find(({ id }) => id === baseClipId)!
  const begin = pixelsToFrames(view, left)
  const beginMovement = begin - base.placedFrame
  const endMovement = begin + pixelsToFrames(view, width) - (base.placedFrame + base.durationFrames)
  return clips.map(({ id, placedFrame, durationFrames }) => ({
    clipId: id,
    placedFrame: placedFrame + beginMovement,
    durationFrames: Math.max(1, durationFrames - beginMovement + endMovement),
  }))
}
