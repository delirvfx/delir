import { ALL_FORMATS, Input, UrlSource, type VideoSample, VideoSampleSink } from 'mediabunny'
import { RenderingFailedException } from '../exceptions'

/** Seconds that decoding forward is faster than seeking */
const MAX_FORWARD_SECONDS = 1

/** Reads frames of a video, decoding continuously while the time goes forward */
export class VideoReader {
  private readonly input: Input
  private readonly opening: Promise<{ sink: VideoSampleSink; duration: number }>
  private samples: AsyncGenerator<VideoSample, void, unknown> | null = null
  /** The sample at the last time, and the one after it */
  private current: VideoSample | null = null
  private upcoming: VideoSample | null = null

  constructor(url: string) {
    this.input = new Input({ source: new UrlSource(url), formats: ALL_FORMATS })
    this.opening = this.open(url)
    // Handled by the callers of `getFrame`
    this.opening.catch(() => {})
  }

  /** Get the frame shown at the time in seconds. The caller has to close it. */
  public async getFrame(time: number, { loop = false } = {}): Promise<VideoFrame | null> {
    const { sink, duration } = await this.opening
    const position = Math.max(0, loop && duration > 0 ? time % duration : time)

    const isForward =
      this.current && position >= this.current.timestamp && position - this.current.timestamp < MAX_FORWARD_SECONDS
    if (!isForward) {
      await this.rewind()
      // Beyond the end the last frame is shown
      const start = Math.min(position, Math.max(0, duration - 0.001))
      this.samples = sink.samples(start)
      this.current = (await this.samples.next()).value ?? null
      this.upcoming = this.current && ((await this.samples.next()).value ?? null)
    }

    while (this.upcoming && this.upcoming.timestamp <= position) {
      this.current?.close()
      this.current = this.upcoming
      this.upcoming = (await this.samples!.next()).value ?? null
    }
    return this.current?.toVideoFrame() ?? null
  }

  public async destroy() {
    await this.rewind()
    this.input.dispose()
  }

  private async open(url: string) {
    const track = await this.input.getPrimaryVideoTrack()
    if (!track) throw new RenderingFailedException(`No video in ${url}`)
    if (!(await track.canDecode())) throw new RenderingFailedException(`The video can't be decoded: ${url}`)
    return { sink: new VideoSampleSink(track), duration: await track.computeDuration() }
  }

  private async rewind() {
    this.current?.close()
    this.upcoming?.close()
    this.current = null
    this.upcoming = null
    const { samples } = this
    this.samples = null
    await samples?.return()
  }
}
