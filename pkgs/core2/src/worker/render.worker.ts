import './provideDocument'
import { RenderingFailedException } from '../exceptions'
import { FrameRenderer } from '../renderer/04_frame/FrameRenderer'
import type { HostBridge } from '../renderer/HostBridge'
import { ExternalEffectClient } from './ExternalEffectClient'
import type { FromRenderWorker, HostRequest, ToRenderWorker } from './messages'
import { Replica } from './Replica'
import { deserializeError, serializeError } from './serializeError'

type RenderJob = Extract<ToRenderWorker, { type: 'render' }>

const post = (message: FromRenderWorker, transfer: Transferable[] = []) => postMessage(message, { transfer })

const replica = new Replica()
const jobs: RenderJob[] = []
let isRendering = false
/** What has to be forgotten before the next frame. The running one still uses it. */
let staleData: 'document' | 'plugins' | null = null

const hostRequests = new Map<number, PromiseWithResolvers<ImageBitmap>>()
let lastRequestId = 0
const requestHost = (request: HostRequest, transfer: Transferable[] = []) => {
  const requestId = ++lastRequestId
  const resolvers = Promise.withResolvers<ImageBitmap>()
  hostRequests.set(requestId, resolvers)
  post({ type: 'hostRequest', requestId, request }, transfer)
  return resolvers.promise
}

let externalEffects: ExternalEffectClient | null = null

const host: HostBridge = {
  drawSketch: (target, audioBuffer) => requestHost({ type: 'drawSketch', ...target, audioBuffer }),
  applyEffect: (target, image) => requestHost({ type: 'applyEffect', ...target, image }, [image]),
  applyExternalEffect: async (request) => {
    if (!externalEffects) throw new RenderingFailedException('External effects are not available')
    return externalEffects.apply(request)
  },
  decodeImage: (url) => requestHost({ type: 'decodeImage', url }),
}
const creatingRenderer = FrameRenderer.create(replica.plugins, host)
creatingRenderer.catch(() => {})

addEventListener('message', ({ data }: MessageEvent<ToRenderWorker>) => {
  if (replica.receive(data)) {
    if (data.type === 'registerPlugins') staleData = 'plugins'
    else staleData ??= 'document'
    return
  }

  switch (data.type) {
    case 'render':
      jobs.push(data)
      void renderJobs()
      break
    case 'connectExternalEffects':
      externalEffects = new ExternalEffectClient(data.ports)
      break
    case 'cancel':
      for (const jobId of data.jobIds) {
        const index = jobs.findIndex((job) => job.jobId === jobId)
        if (index === -1) continue
        jobs.splice(index, 1)
        post({ type: 'cancelled', jobId })
      }
      break
    case 'hostResponse': {
      const request = hostRequests.get(data.requestId)
      hostRequests.delete(data.requestId)
      if (data.image) request?.resolve(data.image)
      else request?.reject(data.error ? deserializeError(data.error) : new Error('No response'))
      break
    }
  }
})

const renderJobs = async () => {
  if (isRendering) return
  isRendering = true
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { jobId } = job
    try {
      const { image, contentSizes, effectErrors } = await render(job)
      post({ type: 'frame', jobId, image, contentSizes, effectErrors }, [image])
    } catch (e) {
      post({ type: 'error', jobId, error: serializeError(e) })
    }
  }
  isRendering = false
}

const render = async ({ compositionId, frame, options, audioBuffer }: RenderJob) => {
  const renderer = await creatingRenderer
  if (staleData === 'plugins') renderer.clear()
  else if (staleData === 'document') renderer.clearRequiredPictures()
  staleData = null

  const evaluate = (frame: number) => replica.evaluators.evaluate(compositionId, frame, audioBuffer)
  const scene = evaluate(frame)
  if (!scene) throw new RenderingFailedException('The composition is not found')
  return renderer.render(scene, evaluate, options)
}
