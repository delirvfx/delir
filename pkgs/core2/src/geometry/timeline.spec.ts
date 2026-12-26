import { createRulerTicks, framesToPixels, moveClips, pixelsToFrames, resizeClips, snapFrames } from './timeline'

const createClip = (id: string, placedFrame: number, durationFrames: number) =>
  ({ id, placedFrame, durationFrames }) as Parameters<typeof moveClips>[0][number]

describe('Conversion of frames', () => {
  it.each([24, 30, 60])('Should convert pixels back to the same frames at %d fps', (framerate) => {
    const view = { framerate, scale: 1.5 }
    expect(pixelsToFrames(view, framesToPixels(view, 120))).toBe(120)
  })

  it('Should make a second as wide regardless of framerate', () => {
    expect(framesToPixels({ framerate: 60, scale: 2 }, 60)).toBe(framesToPixels({ framerate: 24, scale: 2 }, 24))
  })
})

describe('createRulerTicks', () => {
  const getLabels = (framerate: number, scale: number, durationFrames: number) =>
    createRulerTicks({ framerate, scale }, durationFrames).flatMap(({ label }) => label ?? [])

  it('Should label round seconds', () => {
    expect(getLabels(30, 1, 600)).toEqual(['0:00', '0:05', '0:10', '0:15', '0:20'])
  })

  it('Should label frames when zoomed in', () => {
    expect(getLabels(30, 10, 30)).toEqual(['0:00', '0:00+10', '0:00+20', '0:01'])
  })

  it('Should put ticks between labels without crowding', () => {
    const ticks = createRulerTicks({ framerate: 30, scale: 1 }, 300)
    expect(ticks.some(({ label }) => label === null)).toBe(true)
    expect(ticks[1].left - ticks[0].left).toBeGreaterThanOrEqual(7)
  })
})

describe('snapFrames', () => {
  // A frame is a pixel
  const view = { framerate: 30, scale: 1 }

  it('Should stop the nearer edge at a target', () => {
    // The clip of 20 to 60 moves by 38, so its tail comes to 98
    expect(snapFrames(view, 38, [20, 60], [0, 100, 300])).toEqual({ movement: 40, snappedFrame: 100 })
  })

  it('Should keep the movement when no target is near', () => {
    expect(snapFrames(view, 25, [20, 60], [0, 100, 300])).toEqual({ movement: 25, snappedFrame: null })
  })
})

describe('Placement of clips', () => {
  const clips = [createClip('a', 10, 5), createClip('b', 20, 30)]

  it('Should move all clips together', () => {
    expect(moveClips(clips, -3).map(({ placedFrame }) => placedFrame)).toEqual([7, 17])
  })

  it('Should keep at least a frame of the shortest clip', () => {
    expect(resizeClips(clips, 'head', 100)).toEqual([
      { clipId: 'a', placedFrame: 14, durationFrames: 1 },
      { clipId: 'b', placedFrame: 24, durationFrames: 26 },
    ])
    expect(resizeClips(clips, 'tail', -100).map(({ durationFrames }) => durationFrames)).toEqual([1, 26])
    expect(resizeClips(clips, 'tail', 7).map(({ durationFrames }) => durationFrames)).toEqual([12, 37])
  })
})
