import { buildCurvePath, moveHandle } from './keyframeCurve'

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

  describe('buildCurvePath', () => {
    const begin = { x: 10, y: 0 }
    const end = { x: 20, y: 1 }

    it('keeps the value until the end while holding', () => {
      expect(buildCurvePath({ type: 'hold' }, begin, end)).toBe('M 10 0 L 20 0 L 20 1')
    })

    it('goes back from the end value while bouncing', () => {
      const path = buildCurvePath({ type: 'bounce' }, begin, end)
      const values = path.split(' L ').map((point) => Number(point.split(' ').at(-1)))

      expect(path.startsWith('M 10 0 L ')).toBe(true)
      expect(path.endsWith(' L 20 1')).toBe(true)
      expect(values.some((value, i) => i > 0 && value < values[i - 1])).toBe(true)
    })
  })
})
