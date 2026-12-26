import type { CompositionId } from '../document/schema'
import type { CompositionInfo } from '../evaluator/FrameScene'
import type { RenderSession } from './RenderSession'

const CHUNK_SECONDS = 0.5
/** Seconds of sounds to schedule ahead of the clock */
const LOOKAHEAD_SECONDS = 1.5
/** Delay to schedule the first sound in time */
const START_DELAY_SECONDS = 0.05

/** Plays the sounds of a composition repeatedly, and gives the time of the playback */
export class AudioPlayer {
  private readonly context: AudioContext
  private readonly gain: GainNode
  private startTime: number | null = null
  private nextChunk = 0
  private isMixing = false

  constructor(
    private readonly session: RenderSession,
    private readonly compositionId: CompositionId,
    private readonly composition: CompositionInfo,
    private readonly beginFrame: number,
    volume: number,
  ) {
    this.context = new AudioContext({ sampleRate: composition.samplingRate })
    this.gain = new GainNode(this.context, { gain: volume })
    this.gain.connect(this.context.destination)
  }

  public setVolume(volume: number) {
    this.gain.gain.value = volume
  }

  /** Start the clock after the first sound got ready */
  public async start(waitFor: Promise<unknown>) {
    const [chunk] = await Promise.all([this.mixChunk(0), waitFor, this.context.resume()])
    this.startTime = this.context.currentTime + START_DELAY_SECONDS
    this.nextChunk = 1
    this.schedule(chunk, 0)
  }

  /** Seconds from the start */
  public getTime(): number {
    return this.startTime === null ? 0 : Math.max(0, this.context.currentTime - this.startTime)
  }

  /** Prepare the following sounds. Call this repeatedly while playing. */
  public async continue() {
    if (this.isMixing || this.nextChunk * CHUNK_SECONDS > this.getTime() + LOOKAHEAD_SECONDS) return
    this.isMixing = true
    // Skip sounds that are already in the past
    const index = Math.max(this.nextChunk, Math.floor(this.getTime() / CHUNK_SECONDS))
    this.nextChunk = index + 1
    try {
      this.schedule(await this.mixChunk(index), index)
    } finally {
      this.isMixing = false
    }
  }

  public stop() {
    void this.context.close()
  }

  private schedule(channels: Float32Array<ArrayBuffer>[], index: number) {
    if (this.context.state === 'closed' || channels.length === 0) return
    const buffer = new AudioBuffer({
      length: channels[0].length,
      numberOfChannels: channels.length,
      sampleRate: this.composition.samplingRate,
    })
    channels.forEach((channel, ch) => buffer.copyToChannel(channel, ch))
    const source = new AudioBufferSourceNode(this.context, { buffer })
    source.connect(this.gain)

    const time = this.startTime! + index * CHUNK_SECONDS
    const delay = Math.max(0, this.context.currentTime - time)
    if (delay < buffer.duration) source.start(time + delay, delay)
  }

  private async mixChunk(index: number): Promise<Float32Array<ArrayBuffer>[]> {
    const { samplingRate, framerate, durationFrames, audioChannels } = this.composition
    const length = Math.round(samplingRate * CHUNK_SECONDS)
    const totalLength = Math.round((durationFrames / framerate) * samplingRate)
    const chunk = Array.from({ length: audioChannels }, () => new Float32Array(length))

    let position = Math.round((this.beginFrame / framerate) * samplingRate) + index * length
    for (let filled = 0; filled < length;) {
      // The sound goes back to the beginning together with the picture
      const begin = position % totalLength
      const count = Math.min(length - filled, totalLength - begin)
      const channels = await this.session.mix(this.compositionId, begin, count)
      channels.forEach((channel, ch) => chunk[ch].set(channel, filled))
      filled += count
      position += count
    }
    return chunk
  }
}
