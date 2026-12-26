import { DelirDocument } from '../document/DelirDocument'
import type { CompositionId } from '../document/schema'
import { RenderingFailedException } from '../exceptions'
import type { CompositionInfo } from '../evaluator/FrameScene'
import type { RenderOptions } from '../renderer/04_frame/FrameRenderer'
import { RenderSession, type RenderSessionOptions } from './RenderSession'
import type { RenderResult } from './RenderWorker'

const MAX_WAITING_BYTES = 512 * 1024 * 1024

/** All frames and sounds of a composition as of now. Later edits don't affect them. */
export class MovieFrames {
  public readonly composition: CompositionInfo
  private readonly document: DelirDocument
  private readonly session: RenderSession

  constructor(
    { document, ...sessionOptions }: RenderSessionOptions,
    private readonly compositionId: CompositionId,
    private readonly options: RenderOptions,
  ) {
    this.document = new DelirDocument()
    this.document.applyUpdate(document.encodeState())
    const composition = this.document.get('compositions', compositionId)
    if (!composition) throw new RenderingFailedException('The composition is not found')
    this.composition = composition
    this.session = new RenderSession({ document: this.document, ...sessionOptions })
  }

  /** Draw all frames in order. The receiver has to close the images. */
  public async *render(): AsyncGenerator<{ frame: number; image: VideoFrame }, void, unknown> {
    const { width, height, durationFrames } = this.composition
    const affordable = Math.max(1, Math.floor(MAX_WAITING_BYTES / (width * height * 4)))
    const maxWaiting = Math.min(this.session.getParallelFrames(this.compositionId), affordable)

    const waiting: Promise<RenderResult>[] = []
    let requested = 0
    try {
      for (let frame = 0; frame < durationFrames; frame++) {
        while (requested < durationFrames && waiting.length < maxWaiting) {
          const rendering = this.session.render({ compositionId: this.compositionId, frame: requested++ }, this.options)
          // The failure is reported when the frame is waited for
          rendering.catch(() => {})
          waiting.push(rendering)
        }
        const drawn = await waiting.shift()!
        if (!drawn) return
        yield { frame, image: drawn.image }
      }
    } finally {
      for (const rendering of waiting) rendering.then((drawn) => drawn?.image.close()).catch(() => {})
    }
  }

  /** Mix samples from the position on the composition */
  public mix(begin: number, length: number) {
    return this.session.mix(this.compositionId, begin, length)
  }

  public destroy() {
    this.session.destroy()
    this.document.destroy()
  }
}
