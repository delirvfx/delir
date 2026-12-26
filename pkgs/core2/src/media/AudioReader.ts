import { ALL_FORMATS, AudioSampleSink, type AudioSample, Input, UrlSource } from 'mediabunny'
import { RenderingFailedException } from '../exceptions'

interface Chunk {
  /** Index of the first sample from the beginning of the file */
  begin: number
  channels: Float32Array[]
}

/** Reads PCM samples of a file, decoding continuously while the position goes forward */
export class AudioReader {
  private readonly input: Input
  private readonly opening: Promise<{ sink: AudioSampleSink; sampleRate: number }>
  private samples: AsyncGenerator<AudioSample, void, unknown> | null = null
  private chunks: Chunk[] = []
  private isEnded = false

  constructor(url: string) {
    this.input = new Input({ source: new UrlSource(url), formats: ALL_FORMATS })
    this.opening = this.open(url)
    // Handled by the callers of `read`
    this.opening.catch(() => {})
  }

  public async getSampleRate(): Promise<number> {
    return (await this.opening).sampleRate
  }

  /** Read samples at the rate of the file. Out of the file is silent. */
  public async read(begin: number, length: number): Promise<Float32Array[]> {
    const { sink, sampleRate } = await this.opening
    const end = begin + length

    const firstBegin = this.chunks.at(0)?.begin ?? 0
    const isContinuous = this.samples && begin >= firstBegin && begin <= this.getBufferedEnd() + sampleRate
    if (!isContinuous) {
      await this.samples?.return()
      this.chunks = []
      this.isEnded = false
      this.samples = sink.samples(Math.max(0, begin / sampleRate))
    }

    while (!this.isEnded && this.getBufferedEnd() < end) {
      const { value: sample } = await this.samples!.next()
      if (!sample) {
        this.isEnded = true
        break
      }
      this.chunks.push(toChunk(sample))
      sample.close()
    }

    const channelCount = this.chunks.at(0)?.channels.length ?? 1
    const result = Array.from({ length: channelCount }, () => new Float32Array(length))
    for (const chunk of this.chunks) {
      const from = Math.max(begin, chunk.begin)
      const to = Math.min(end, chunk.begin + chunk.channels[0].length)
      if (from >= to) continue
      result.forEach((output, ch) => {
        output.set(chunk.channels[ch].subarray(from - chunk.begin, to - chunk.begin), from - begin)
      })
    }
    // The next reading begins a little before the end of this one
    this.chunks = this.chunks.filter((chunk) => chunk.begin + chunk.channels[0].length > end - sampleRate / 10)
    return result
  }

  public destroy() {
    void this.samples?.return()
    this.input.dispose()
  }

  private getBufferedEnd() {
    const last = this.chunks.at(-1)
    return last ? last.begin + last.channels[0].length : 0
  }

  private async open(url: string) {
    const track = await this.input.getPrimaryAudioTrack()
    if (!track) throw new RenderingFailedException(`No audio in ${url}`)
    if (!(await track.canDecode())) throw new RenderingFailedException(`The audio can't be decoded: ${url}`)
    return { sink: new AudioSampleSink(track), sampleRate: track.sampleRate }
  }
}

const toChunk = (sample: AudioSample): Chunk => ({
  begin: Math.round(sample.timestamp * sample.sampleRate),
  channels: Array.from({ length: sample.numberOfChannels }, (_, planeIndex) => {
    const channel = new Float32Array(sample.numberOfFrames)
    sample.copyTo(channel, { format: 'f32-planar', planeIndex })
    return channel
  }),
})
