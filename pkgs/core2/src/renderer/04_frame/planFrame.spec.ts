import { planFrame } from './planFrame'

describe('planFrame', () => {
  const plan = (...clips: [renderer: string, effectCount: number][]) =>
    planFrame({
      clips: clips.map(([renderer, effectCount], index) => ({
        clipId: `${index}`,
        renderer,
        effects: Array(effectCount).fill({}),
      })) as any,
    }).map(({ type, clip }) => `${clip.clipId}:${type}`)

  it('Should draw clips without effects directly into the frame', () => {
    expect(plan(['solid', 0], ['video', 1], ['text', 0])).toEqual(['0:draw', '1:drawWithEffects', '2:draw'])
  })

  it('Should skip sounds and adjustments that change nothing', () => {
    expect(plan(['audio', 0], ['adjustment', 0], ['adjustment', 2])).toEqual(['2:adjust'])
  })
})
