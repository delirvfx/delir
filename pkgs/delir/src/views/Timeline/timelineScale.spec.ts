import { buildRulerTicks, createTimelineScale } from './timelineScale'

describe('createTimelineScale', () => {
  it.each([24, 30, 60])('Should convert pixels back to the same frames at %d fps', (framerate) => {
    const scale = createTimelineScale({ framerate, zoom: 1.5 })
    expect(scale.pxToFrames(scale.framesToPx(120))).toBe(120)
  })

  it('Should make a second as wide regardless of framerate', () => {
    expect(createTimelineScale({ framerate: 60, zoom: 2 }).framesToPx(60)).toBe(
      createTimelineScale({ framerate: 24, zoom: 2 }).framesToPx(24),
    )
  })
})

describe('buildRulerTicks', () => {
  const getLabels = (framerate: number, zoom: number, durationFrames: number) =>
    buildRulerTicks(createTimelineScale({ framerate, zoom }), durationFrames).flatMap(({ label }) => label ?? [])

  it('Should label round seconds', () => {
    expect(getLabels(30, 1, 600)).toEqual(['0:00', '0:05', '0:10', '0:15', '0:20'])
  })

  it('Should label frames when zoomed in', () => {
    expect(getLabels(30, 10, 30)).toEqual(['0:00', '0:00+10', '0:00+20', '0:01'])
  })

  it('Should put ticks between labels without crowding', () => {
    const scale = createTimelineScale({ framerate: 30, zoom: 1 })
    const ticks = buildRulerTicks(scale, 300)
    expect(ticks.some(({ label }) => label === null)).toBe(true)
    expect(scale.framesToPx(ticks[1].frame - ticks[0].frame)).toBeGreaterThanOrEqual(7)
  })
})
