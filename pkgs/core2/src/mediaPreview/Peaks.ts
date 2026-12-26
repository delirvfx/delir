/** Samples summarized into a pair of the lowest and the highest value */
export const SAMPLES_PER_PEAK = 256

/** Summarizes samples given continuously, joining all channels */
export class PeakCollector {
  private readonly pairs: number[] = []
  private min = 1
  private max = -1
  private count = 0

  public add(channels: readonly Float32Array[]) {
    const length = channels[0]?.length ?? 0
    for (let i = 0; i < length; i++) {
      for (const channel of channels) {
        this.min = Math.min(this.min, channel[i])
        this.max = Math.max(this.max, channel[i])
      }
      if (++this.count === SAMPLES_PER_PEAK) this.closePeak()
    }
  }

  /** Close the last peak, which can be shorter than the others */
  public finish() {
    if (this.count > 0) this.closePeak()
  }

  /** Take the peaks completed after the last call, as pairs of -127 to 127 */
  public take(): Int8Array<ArrayBuffer> {
    return Int8Array.from(this.pairs.splice(0))
  }

  private closePeak() {
    this.pairs.push(toInt8(this.min), toInt8(this.max))
    this.min = 1
    this.max = -1
    this.count = 0
  }
}

const toInt8 = (value: number) => Math.round(Math.max(-1, Math.min(value, 1)) * 127)

/** Range of values for each pixel, from -1 to 1. Both are 0 out of the sound. */
export interface WaveformColumns {
  mins: Float32Array
  maxes: Float32Array
}

/** Summarize peaks into columns of the same duration */
export const createColumns = (
  peaks: Int8Array,
  { begin, step, count }: { /** Number of peaks */ begin: number; step: number; count: number },
): WaveformColumns => {
  const mins = new Float32Array(count)
  const maxes = new Float32Array(count)
  for (let column = 0; column < count; column++) {
    const from = Math.max(0, Math.floor(begin + column * step))
    // A column has at least one peak when the timeline is zoomed in
    const to = Math.min(peaks.length / 2, Math.max(from + 1, Math.floor(begin + (column + 1) * step)))
    for (let i = from; i < to; i++) {
      mins[column] = Math.min(mins[column], peaks[i * 2] / 127)
      maxes[column] = Math.max(maxes[column], peaks[i * 2 + 1] / 127)
    }
  }
  return { mins, maxes }
}
