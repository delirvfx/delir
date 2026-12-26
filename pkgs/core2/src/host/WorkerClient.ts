import { RenderingFailedException } from '../exceptions'
import { deserializeError, type SerializedError } from '../worker/serializeError'

type Response = { requestId: number; type: string; error?: SerializedError }

/** Sends requests to a worker and waits for the response of each */
export class WorkerClient<Message extends { type: string }, Received extends Response> {
  private readonly requests = new Map<number, PromiseWithResolvers<any>>()
  private lastRequestId = 0

  constructor(private readonly worker: Worker) {
    worker.onmessage = ({ data }: MessageEvent<Received>) => {
      const request = this.requests.get(data.requestId)
      this.requests.delete(data.requestId)
      if (data.type === 'error') request?.reject(deserializeError(data.error!))
      else request?.resolve(data)
    }
    worker.onerror = ({ message }) => this.rejectAll(message || 'The worker failed to start')
  }

  public post(message: Message, transfer: Transferable[] = []) {
    this.worker.postMessage(message, transfer)
  }

  public request<Type extends Received['type']>(
    message: Omit<Message, 'requestId'> & { type: string },
    transfer: Transferable[] = [],
  ): Promise<Extract<Received, { type: Type }>> {
    const requestId = ++this.lastRequestId
    const resolvers = Promise.withResolvers<Extract<Received, { type: Type }>>()
    this.requests.set(requestId, resolvers)
    this.worker.postMessage({ ...message, requestId }, transfer)
    return resolvers.promise
  }

  public destroy() {
    this.worker.terminate()
    this.rejectAll('The worker was terminated')
  }

  private rejectAll(message: string) {
    for (const { reject } of this.requests.values()) reject(new RenderingFailedException(message))
    this.requests.clear()
  }
}
