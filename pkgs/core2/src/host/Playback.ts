import type { CompositionId } from '../document/schema'
import type { CompositionInfo } from '../evaluator/FrameScene'
import type { RenderOptions } from '../renderer/04_frame/FrameRenderer'
import { AudioPlayer } from './AudioPlayer'
import type { RenderSession } from './RenderSession'
import type { DrawnFrame } from './RenderWorker'

/** Memory that frames waiting to be shown may use */
const MAX_WAITING_BYTES = 512 * 1024 * 1024
const MIN_WAITING_FRAMES = 3

export interface PlaybackCallbacks {
  onFrame(drawn: DrawnFrame, frame: number): void
  onError(error: Error): void
}

/** Plays a composition repeatedly in time with its sounds, skipping frames that are too late */
export class Playback {
  private readonly audio: AudioPlayer
  /** Frames to show, by the number of frames from the start */
  private readonly waiting = new Map<number, DrawnFrame>()
  private readonly requested = new Set<number>()
  private nextPosition = 0
  private isStopped = false
  private isStarted = false

  constructor(
    private readonly session: RenderSession,
    private readonly compositionId: CompositionId,
    private readonly composition: CompositionInfo,
    private readonly beginFrame: number,
    private readonly options: RenderOptions,
    private readonly callbacks: PlaybackCallbacks,
    volume: number,
  ) {
    this.audio = new AudioPlayer(session, compositionId, composition, beginFrame, volume)
    void this.start()
  }

  public setVolume(volume: number) {
    this.audio.setVolume(volume)
  }

  public stop() {
    if (this.isStopped) return
    this.isStopped = true
    this.session.cancel()
    this.audio.stop()
    for (const { image } of this.waiting.values()) image.close()
    this.waiting.clear()
  }

  private async start() {
    try {
      const firstFrame = Promise.withResolvers<void>()
      this.requestFrames(0, () => firstFrame.resolve())
      await this.audio.start(firstFrame.promise)
      this.isStarted = true
    } catch (e) {
      this.fail(e)
    }
  }

  private tick() {
    if (this.isStopped) return
    this.audio.continue().catch((e) => this.fail(e))

    const position = Math.floor(this.audio.getTime() * this.composition.framerate)
    this.showFrame(position)
    this.requestFrames(position)
  }

  private showFrame(position: number) {
    const ready = [...this.waiting.keys()].filter((waiting) => waiting <= position).sort((a, b) => a - b)
    const latest = ready.pop()
    for (const late of ready) {
      this.waiting.get(late)!.image.close()
      this.waiting.delete(late)
    }
    if (latest === undefined) return
    const drawn = this.waiting.get(latest)!
    this.waiting.delete(latest)
    this.callbacks.onFrame(drawn, this.toFrame(latest))
  }

  private requestFrames(position: number, onFirst?: () => void) {
    this.nextPosition = Math.max(this.nextPosition, position)
    const limit = this.getMaxWaitingFrames()
    while (this.waiting.size + this.requested.size < limit) void this.request(this.nextPosition++, onFirst)
    if (onFirst) this.animate()
  }

  private animate() {
    const step = () => {
      if (this.isStopped) return
      if (this.isStarted) this.tick()
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }

  private async request(position: number, onFirst?: () => void) {
    this.requested.add(position)
    try {
      const target = { compositionId: this.compositionId, frame: this.toFrame(position) }
      const drawn = await this.session.render(target, this.options)
      if (!drawn) return
      if (this.isStopped) drawn.image.close()
      else this.waiting.set(position, drawn)
      if (position === 0) onFirst?.()
    } catch (e) {
      this.fail(e)
    } finally {
      this.requested.delete(position)
    }
  }

  private toFrame(position: number) {
    return (this.beginFrame + position) % this.composition.durationFrames
  }

  private getMaxWaitingFrames() {
    const { width, height } = this.composition
    const affordable = Math.floor(MAX_WAITING_BYTES / (width * height * 4))
    return Math.max(MIN_WAITING_FRAMES, Math.min(this.session.getParallelFrames(this.compositionId), affordable))
  }

  private fail(error: Error) {
    if (this.isStopped) return
    this.stop()
    this.callbacks.onError(error)
  }
}
