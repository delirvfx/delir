const HALF_TAPS = 8

/** Samples needed before and after the range to resample */
export const RESAMPLING_MARGIN = HALF_TAPS

/**
 * Resample with a windowed sinc filter.
 * `position` is where the first output sample is in the input.
 */
export const resample = (input: Float32Array, position: number, step: number, length: number): Float32Array => {
  const output = new Float32Array(length)
  // Cut frequencies that the output rate can't express
  const cutoff = Math.min(1, 1 / step)

  for (let i = 0; i < length; i++) {
    const center = position + i * step
    const nearest = Math.floor(center)
    let sum = 0
    let weightSum = 0
    for (let tap = nearest - HALF_TAPS + 1; tap <= nearest + HALF_TAPS; tap++) {
      const offset = tap - center
      const weight = sinc(offset * cutoff) * (0.5 + 0.5 * Math.cos((Math.PI * offset) / HALF_TAPS))
      sum += (input[tap] ?? 0) * weight
      weightSum += weight
    }
    output[i] = sum / weightSum
  }
  return output
}

const sinc = (x: number) => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x))
