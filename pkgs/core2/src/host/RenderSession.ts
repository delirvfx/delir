import type { DelirDocument } from '../document/DelirDocument'
import type { AssetId, CompositionId } from '../document/schema'
import { createEvaluatorStack } from '../evaluator/createEvaluatorStack'
import type { DocumentEvaluatorStack } from '../evaluator/DocumentEvaluatorStack'
import type { EntityOverrides } from '../evaluator/overlayDocument'
import { OVERRIDE_STAGE_ID } from '../evaluator/stages/overrideStage'
import type { AssetResolver } from '../params/values'
import type { ExternalEffectPorts } from '../plugin/externalEffect'
import type { PluginRegistry, PluginSource } from '../plugin/PluginRegistry'
import type { RenderOptions } from '../renderer/04_frame/FrameRenderer'
import type { FromAudioWorker, HostRequest, RenderTarget, ReplicaMessage, ToAudioWorker } from '../worker/messages'
import { EffectHost } from './EffectHost'
import { SketchHost } from './p5/SketchHost'
import { type RenderResult, RenderWorker } from './RenderWorker'
import { WorkerClient } from './WorkerClient'

export interface RenderSessionOptions {
  document: DelirDocument
  /** Plugins evaluated on the main thread, and their sources to be evaluated in workers */
  plugins: PluginRegistry
  pluginSources: readonly PluginSource[]
  /** Converts a path saved in the project to a loadable URL */
  resolveAssetUrl: (path: string) => string
  workerCount: number
  connectExternalEffects?: () => ExternalEffectPorts
}

/**
 * Number of consecutive frames drawn by the same worker.
 * Videos are compressed as differences between frames, so workers taking turns on every frame
 * would decode the same ones.
 */
const SEGMENT_FRAMES = 12

/** Workers that draw and mix a document, kept the same as it */
export class RenderSession {
  public readonly evaluators: DocumentEvaluatorStack
  public readonly resolveAsset: AssetResolver
  private readonly renderWorkers: RenderWorker[]
  private readonly audioWorker: WorkerClient<ToAudioWorker, FromAudioWorker>
  private readonly sketches: SketchHost
  private readonly effects: EffectHost
  private readonly document: DelirDocument
  private readonly plugins: PluginRegistry
  private readonly resolveAssetUrl: (path: string) => string
  private readonly unsubscribes: (() => void)[]
  private isAudioReferred: boolean | null = null

  constructor({
    document,
    plugins,
    pluginSources,
    resolveAssetUrl,
    workerCount,
    connectExternalEffects,
  }: RenderSessionOptions) {
    this.document = document
    this.plugins = plugins
    this.resolveAssetUrl = resolveAssetUrl
    this.resolveAsset = (id) => {
      const asset = document.get('assets', id)
      return asset && { id, name: asset.name, fileType: asset.fileType, path: resolveAssetUrl(asset.path) }
    }
    this.evaluators = createEvaluatorStack(
      document,
      this.resolveAsset,
      (processor) => plugins.get(processor)?.parameters ?? null,
    )
    this.sketches = new SketchHost(this.evaluators, this.resolveAsset)
    this.effects = new EffectHost(this.evaluators, plugins)

    this.renderWorkers = Array.from({ length: workerCount }, () => new RenderWorker((request) => this.assist(request)))
    if (connectExternalEffects) {
      for (const worker of this.renderWorkers) worker.connectExternalEffects(connectExternalEffects())
    }
    this.audioWorker = new WorkerClient(
      new Worker(new URL('../worker/audio.worker.ts', import.meta.url), { type: 'module' }),
    )
    this.registerPlugins(pluginSources)
    this.sendAssetUrls()
    this.broadcast({ type: 'update', update: document.encodeState() })

    this.unsubscribes = [
      document.onUpdate((update) => this.broadcast({ type: 'update', update })),
      document.onChange((changes) => {
        this.isAudioReferred = null
        this.sketches.invalidate(changes)
        if (changes.some(({ table }) => table === 'assets')) this.sendAssetUrls()
      }),
    ]
  }

  /** Whether frames can be drawn in any order by several workers */
  public isDistributable(compositionId: CompositionId): boolean {
    return this.document.getChildIds('layers', compositionId).every((layerId) =>
      this.document.getChildIds('clips', layerId).every((clipId) => {
        if (this.document.get('clips', clipId)!.renderer === 'p5js') return false
        return this.document
          .getChildIds('effects', clipId)
          .every((id) => this.plugins.get(this.document.get('effects', id)!.processor)?.runtime !== 'main')
      }),
    )
  }

  /** Number of frames to request at once to keep all workers busy */
  public getParallelFrames(compositionId: CompositionId): number {
    return this.isDistributable(compositionId) ? this.renderWorkers.length * SEGMENT_FRAMES : 1
  }

  public async render(target: RenderTarget, options: RenderOptions): Promise<RenderResult> {
    const audioBuffer = this.hasAudioReference() ? await this.getAudioAt(target) : null
    const index = this.isDistributable(target.compositionId)
      ? Math.floor(target.frame / SEGMENT_FRAMES) % this.renderWorkers.length
      : 0
    return this.renderWorkers[index].render(target, options, audioBuffer)
  }

  public cancel() {
    for (const worker of this.renderWorkers) worker.cancel()
  }

  /** Mix samples from the position on the composition */
  public async mix(compositionId: CompositionId, begin: number, length: number): Promise<Float32Array<ArrayBuffer>[]> {
    const { channels } = await this.audioWorker.request<'mixed'>({
      type: 'mix',
      compositionId,
      begin,
      length,
    } as Omit<ToAudioWorker, 'requestId'>)
    return channels
  }

  /** Show other entities instead of the ones in the document */
  public setOverrides(overrides: EntityOverrides) {
    this.evaluators.setState(OVERRIDE_STAGE_ID, overrides)
    this.broadcast({ type: 'setEvaluatorState', evaluatorId: OVERRIDE_STAGE_ID, state: overrides })
  }

  /** Evaluate plugins in the workers, after they were evaluated on the main thread */
  public registerPlugins(sources: readonly PluginSource[]) {
    this.effects.clear()
    this.broadcast({ type: 'registerPlugins', plugins: [...sources] })
  }

  public destroy() {
    for (const unsubscribe of this.unsubscribes) unsubscribe()
    for (const worker of this.renderWorkers) worker.destroy()
    this.audioWorker.destroy()
    this.sketches.destroy()
  }

  private broadcast(message: ReplicaMessage) {
    for (const worker of [...this.renderWorkers, this.audioWorker]) worker.post(message)
  }

  private sendAssetUrls() {
    const urls: Record<AssetId, string> = {}
    for (const id of this.document.getChildIds('assets')) {
      urls[id] = this.resolveAssetUrl(this.document.get('assets', id)!.path)
    }
    this.broadcast({ type: 'setAssetUrls', urls })
  }

  private assist(request: HostRequest): Promise<ImageBitmap> {
    switch (request.type) {
      case 'drawSketch':
        return this.sketches.draw(request)
      case 'applyEffect':
        return this.effects.apply(request, request.image)
      case 'decodeImage':
        return decodeImage(request.url)
    }
  }

  /** Scripts rarely use sounds, so mix them for drawing only when a script mentions them */
  private hasAudioReference(): boolean {
    if (this.isAudioReferred === null) {
      const { clips, effects, keyframes } = this.document.toData()
      const expressions = [...clips, ...effects].flatMap(({ expressions }) => Object.values(expressions))
      const values = [...expressions, ...keyframes.map(({ value }) => value)]
      this.isAudioReferred = values.some(
        (value) => typeof value === 'object' && value?.type === 'expression' && value.code.includes('audioBuffer'),
      )
    }
    return this.isAudioReferred
  }

  /** Mix the second that the frame is in */
  private async getAudioAt({ compositionId, frame }: RenderTarget) {
    const composition = this.document.get('compositions', compositionId)
    if (!composition) return null
    const { framerate, samplingRate } = composition
    return this.mix(compositionId, Math.floor(frame / framerate) * samplingRate, samplingRate)
  }
}

/** Decode with an element, which supports also SVG */
const decodeImage = async (url: string) => {
  const image = new Image()
  // Images loaded without CORS can't be used by WebGPU
  image.crossOrigin = 'anonymous'
  image.src = url
  await image.decode()
  return createImageBitmap(image)
}
