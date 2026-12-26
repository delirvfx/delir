const PX_PER_SEC = 30

/** Conversion between frames and pixels on the timeline */
export interface TimelineScale {
  framerate: number
  framesToPx: (frames: number) => number
  pxToFrames: (px: number) => number
}

export const createTimelineScale = ({ framerate, zoom }: { framerate: number; zoom: number }): TimelineScale => {
  const pxPerFrame = (PX_PER_SEC * zoom) / framerate

  return {
    framerate,
    framesToPx: (frames) => frames * pxPerFrame,
    pxToFrames: (px) => Math.round(px / pxPerFrame),
  }
}

export interface RulerTick {
  frame: number
  /** null for the ticks between labels */
  label: string | null
}

const MIN_LABEL_INTERVAL_PX = 64
const MIN_TICK_INTERVAL_PX = 7
const SECOND_INTERVALS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600]

/** Ticks at round numbers of seconds, or of frames when the timeline is zoomed in */
export const buildRulerTicks = ({ framerate, framesToPx }: TimelineScale, durationFrames: number): RulerTick[] => {
  const fps = Math.round(framerate)
  const frameIntervals = [1, 2, 5, 10, 15, 30].filter((interval) => interval < fps && fps % interval === 0)
  const intervals = [...frameIntervals, ...SECOND_INTERVALS.map((seconds) => seconds * fps)]

  const labelInterval = intervals.find((interval) => framesToPx(interval) >= MIN_LABEL_INTERVAL_PX) ?? intervals.at(-1)!
  const tickInterval =
    intervals.find((interval) => labelInterval % interval === 0 && framesToPx(interval) >= MIN_TICK_INTERVAL_PX) ??
    labelInterval

  return Array.from({ length: Math.floor(durationFrames / tickInterval) + 1 }, (_, index) => {
    const frame = index * tickInterval
    return { frame, label: frame % labelInterval === 0 ? formatTime(frame, fps) : null }
  })
}

const formatTime = (frame: number, fps: number) => {
  const seconds = Math.floor(frame / fps)
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return frame % fps === 0 ? time : `${time}+${frame % fps}`
}
