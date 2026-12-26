import type { ClipId, EffectId } from '../document/schema'
import { RenderingFailedException } from '../exceptions'
import type { ExternalEffectPorts } from '../plugin/externalEffect'
import type { Size } from '../geometry/matrix'
import type { RenderOptions } from '../renderer/04_frame/FrameRenderer'
import type { FromRenderWorker, HostRequest, RenderTarget, ToRenderWorker } from '../worker/messages'
import { deserializeError, serializeError } from '../worker/serializeError'

export interface DrawnFrame {
  /** The receiver has to close it */
  image: VideoFrame
  contentSizes: Map<ClipId, Size>
  /** Reasons why effects were skipped */
  effectErrors: Map<EffectId, string>
}

/** Null when it was cancelled before it was started */
export type RenderResult = DrawnFrame | null

/** A worker that draws frames in the requested order */
export class RenderWorker {
  private readonly worker = new Worker(new URL('../worker/render.worker.ts', import.meta.url), { type: 'module' })
  private readonly jobs = new Map<number, PromiseWithResolvers<RenderResult>>()
  private lastJobId = 0

  constructor(private readonly handleRequest: (request: HostRequest) => Promise<ImageBitmap>) {
    this.worker.onmessage = ({ data }: MessageEvent<FromRenderWorker>) => void this.receive(data)
    this.worker.onerror = ({ message }) => this.rejectAll(message || 'The worker failed to start')
  }

  public post(message: ToRenderWorker) {
    this.worker.postMessage(message)
  }

  public connectExternalEffects(ports: ExternalEffectPorts) {
    this.worker.postMessage({ type: 'connectExternalEffects', ports } satisfies ToRenderWorker, [
      ports.requests,
      ports.responses,
    ])
  }

  public render(
    target: RenderTarget,
    options: RenderOptions,
    audioBuffer: Float32Array[] | null,
  ): Promise<RenderResult> {
    const jobId = ++this.lastJobId
    const resolvers = Promise.withResolvers<RenderResult>()
    this.jobs.set(jobId, resolvers)
    this.post({ type: 'render', jobId, ...target, options, audioBuffer })
    return resolvers.promise
  }

  /** Cancel all frames that are not started yet */
  public cancel() {
    if (this.jobs.size > 0) this.post({ type: 'cancel', jobIds: [...this.jobs.keys()] })
  }

  public destroy() {
    this.worker.terminate()
    this.rejectAll('The worker was terminated')
  }

  private async receive(message: FromRenderWorker) {
    if (message.type === 'hostRequest') {
      const { requestId, request } = message
      try {
        const image = await this.handleRequest(request)
        this.worker.postMessage({ type: 'hostResponse', requestId, image }, [image])
      } catch (e) {
        this.post({ type: 'hostResponse', requestId, error: serializeError(e) })
      }
      return
    }

    const job = this.jobs.get(message.jobId)
    this.jobs.delete(message.jobId)
    if (message.type === 'frame') {
      const { image, contentSizes, effectErrors } = message
      if (job) job.resolve({ image, contentSizes, effectErrors })
      else image.close()
    } else if (message.type === 'cancelled') job?.resolve(null)
    else job?.reject(deserializeError(message.error))
  }

  private rejectAll(message: string) {
    for (const { reject } of this.jobs.values()) reject(new RenderingFailedException(message))
    this.jobs.clear()
  }
}
