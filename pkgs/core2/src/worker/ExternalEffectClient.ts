import { RenderingFailedException } from '../exceptions'
import type { ExternalEffectPorts, ExternalEffectRequest, ExternalEffectResponse } from '../plugin/externalEffect'

/** Sends requests of external effects, and waits for their pictures */
export class ExternalEffectClient {
  private readonly waiting = new Map<number, PromiseWithResolvers<VideoFrame>>()
  private lastRequestId = 0

  constructor(private readonly ports: ExternalEffectPorts) {
    ports.responses.onmessage = ({ data }: MessageEvent<ExternalEffectResponse>) => {
      const request = this.waiting.get(data.requestId)
      this.waiting.delete(data.requestId)
      if ('image' in data) {
        if (request) request.resolve(data.image)
        else data.image.close()
      } else request?.reject(new RenderingFailedException(data.error))
    }
  }

  public apply(request: Omit<ExternalEffectRequest, 'requestId'>): Promise<VideoFrame> {
    const requestId = ++this.lastRequestId
    const resolvers = Promise.withResolvers<VideoFrame>()
    this.waiting.set(requestId, resolvers)
    this.ports.requests.postMessage({ ...request, requestId } satisfies ExternalEffectRequest)
    return resolvers.promise
  }
}
