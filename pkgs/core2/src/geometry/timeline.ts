import type { ClipPlacement } from '../document/commands/clips'
import type { Clip, ClipId } from '../document/schema'
import { findSnap } from './snap'

/** How the time is shown on the timeline */
export interface TimelineView {
  framerate: number
  scale: number
}

export interface RulerTick {
  frame: number
  left: number
  /** Null for the ticks between labels */
  label: string | null
}

export type ClipEdge = 'head' | 'tail'

/** Movement in frames, and the frame that it was attracted to */
export interface SnappedMovement {
  movement: number
  snappedFrame: number | null
}

const PIXELS_PER_SECOND = 30
const SNAP_DISTANCE = 6

const MIN_LABEL_INTERVAL = 64
const MIN_TICK_INTERVAL = 7
const FRAME_INTERVALS = [1, 2, 5, 10, 15, 30]
const SECOND_INTERVALS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600]

export const framesToPixels = ({ framerate, scale }: TimelineView, frames: number) =>
  (frames / framerate) * PIXELS_PER_SECOND * scale

export const pixelsToFrames = ({ framerate, scale }: TimelineView, pixels: number) =>
  Math.round((pixels / (PIXELS_PER_SECOND * scale)) * framerate)

/** Place ticks at round numbers of seconds, or of frames when the timeline is zoomed in */
export const createRulerTicks = (view: TimelineView, durationFrames: number): RulerTick[] => {
  const fps = Math.round(view.framerate)
  const intervals = [
    ...FRAME_INTERVALS.filter((interval) => interval < fps && fps % interval === 0),
    ...SECOND_INTERVALS.map((seconds) => seconds * fps),
  ]
  const labelInterval =
    intervals.find((interval) => framesToPixels(view, interval) >= MIN_LABEL_INTERVAL) ?? intervals.at(-1)!
  const tickInterval =
    intervals.find(
      (interval) => labelInterval % interval === 0 && framesToPixels(view, interval) >= MIN_TICK_INTERVAL,
    ) ?? labelInterval

  return Array.from({ length: Math.floor(durationFrames / tickInterval) + 1 }, (_, index) => {
    const frame = index * tickInterval
    return {
      frame,
      left: framesToPixels(view, frame),
      label: frame % labelInterval === 0 ? formatTime(frame, fps) : null,
    }
  })
}

/** Convert a movement in pixels to frames, stopping one of the edges at a near target */
export const snapFrames = (
  view: TimelineView,
  pixels: number,
  edges: readonly number[],
  targets: readonly number[],
): SnappedMovement => {
  const movement = pixelsToFrames(view, pixels)
  const snap = findSnap(
    edges.map((edge) => edge + movement),
    targets,
    pixelsToFrames(view, SNAP_DISTANCE),
  )
  return snap ? { movement: movement + snap.gap, snappedFrame: snap.position } : { movement, snappedFrame: null }
}

export const moveClips = (clips: readonly Clip[], movement: number): ClipPlacement[] =>
  clips.map(({ id, placedFrame, durationFrames }) => ({
    clipId: id,
    placedFrame: placedFrame + movement,
    durationFrames,
  }))

/** Move the same edge of all clips. No clip gets shorter than a frame. */
export const resizeClips = (clips: readonly Clip[], edge: ClipEdge, movement: number): ClipPlacement[] => {
  const maxShrink = Math.min(...clips.map(({ durationFrames }) => durationFrames)) - 1
  const clamped = edge === 'head' ? Math.min(movement, maxShrink) : Math.max(movement, -maxShrink)
  return clips.map(({ id, placedFrame, durationFrames }) =>
    edge === 'head'
      ? { clipId: id, placedFrame: placedFrame + clamped, durationFrames: durationFrames - clamped }
      : { clipId: id, placedFrame, durationFrames: durationFrames + clamped },
  )
}

/** Frames where the clips begin and end */
export const getClipEdges = (clips: readonly Clip[]): number[] =>
  clips.flatMap(({ placedFrame, durationFrames }) => [placedFrame, placedFrame + durationFrames])

export const getClipEdge = ({ placedFrame, durationFrames }: Clip, edge: ClipEdge) =>
  edge === 'head' ? placedFrame : placedFrame + durationFrames

/** Clips that a drag of the clip moves: the whole selection, unless the clip is out of it */
export const getDraggedClipIds = (clipId: ClipId, selectedIds: readonly ClipId[]): readonly ClipId[] =>
  selectedIds.includes(clipId) ? selectedIds : [clipId]

const formatTime = (frame: number, fps: number) => {
  const seconds = Math.floor(frame / fps)
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return frame % fps === 0 ? time : `${time}+${frame % fps}`
}
