import type { AnyParameterTypeDescriptor, Keyframe } from '@delirvfx/core2'
import { buildBouncePath, moveHandle } from './keyframeCurve'

describe('keyframeCurve', () => {
  describe('moveHandle', () => {
    const begin = { x: 100, y: 200 }
    const end = { x: 300, y: 100 }

    it('moves only the dragged handle', () => {
      const movement = { x: 50, y: -25 }
      expect(moveHandle([0, 0, 1, 1], 'begin', movement, begin, end)).toEqual([0.25, 0.25, 1, 1])
      expect(moveHandle([0, 0, 0.5, 0.5], 'end', movement, begin, end)).toEqual([0, 0, 0.75, 0.75])
    })

    it('keeps time in the transition, and lets the value go beyond it', () => {
      expect(moveHandle([0, 0, 1, 1], 'end', { x: 100, y: -100 }, begin, end)).toEqual([0, 0, 1, 2])
    })

    it('keeps the value rate when both values are the same', () => {
      const flatEnd = { x: 300, y: 200 }
      expect(moveHandle([0, 0, 1, 1], 'end', { x: -100, y: 30 }, begin, flatEnd)).toEqual([0, 0, 0.5, 1])
    })
  })

  it('builds a path of a bounce from one keyframe to the next', () => {
    const descriptor = { type: 'NUMBER', paramName: 'x' } as AnyParameterTypeDescriptor
    const keyframe: Keyframe = {
      id: 'a',
      ownerId: 'clip',
      paramName: 'x',
      frameOnClip: 10,
      value: 0,
      curve: { type: 'bounce' },
    }
    const path = buildBouncePath(descriptor, keyframe, { ...keyframe, id: 'b', frameOnClip: 20, value: 1 }, (x, y) => ({
      x,
      y,
    }))
    const values = path.split(' L ').map((point) => Number(point.split(' ').at(-1)))

    expect(path.startsWith('M 10 0 L ')).toBe(true)
    expect(path.endsWith(' L 20 1')).toBe(true)
    expect(values.some((value, i) => i > 0 && value < values[i - 1])).toBe(true)
  })
})
