import { RESAMPLING_MARGIN, resample } from './resample'

const sine = (rate: number, length: number, begin = 0) =>
  Float32Array.from({ length }, (_, i) => Math.sin((2 * Math.PI * 440 * (i + begin)) / rate))

describe('resample', () => {
  it.each([
    [44100, 48000],
    [48000, 44100],
  ])('Should keep the wave from %d Hz to %d Hz', (from, to) => {
    const input = sine(from, 2000, -RESAMPLING_MARGIN)
    const output = resample(input, RESAMPLING_MARGIN, from / to, 1000)
    const expected = sine(to, 1000)
    expect(Math.max(...output.map((value, i) => Math.abs(value - expected[i])))).toBeLessThan(0.01)
  })
})
