import { type Commands, createCommands } from './document/commands'
import { DelirDocument } from './document/DelirDocument'
import { History } from './document/history'
import { type ClipId, type CompositionId, createEmptyProjectData, type ProjectData } from './document/schema'
import { createExpressionTypeDefinition } from './evaluator/expression/typeDefinition'
import { RenderingFailedException } from './exceptions'
import { EntityStore } from './host/EntityStore'
import { MediaPreview } from './host/MediaPreview'
import { MovieFrames } from './host/MovieFrames'
import { Preview } from './host/Preview'
import { RenderSession } from './host/RenderSession'
import { Spatial } from './host/Spatial'
import { Timeline } from './host/Timeline'
import { WorkerClient } from './host/WorkerClient'
import { type EncodeOptions, type PackedAssets, replacePaths } from './io/projectFile'
import type { ExternalEffectPorts } from './plugin/externalEffect'
import { PluginRegistry, type PluginSource, type PluginSummary } from './plugin/PluginRegistry'
import type { RenderOptions } from './renderer/04_frame/FrameRenderer'
import { CLIP_TYPES } from './params/clipTypes'
import type { AnyParameterTypeDescriptor } from './params/TypeDescriptor'
import type { FromSaveWorker, ToSaveWorker } from './worker/messages'

export interface DelirOptions {
  /** Converts a path saved in the project to a loadable URL */
  resolveAssetUrl?: (path: string) => string
  /** Number of workers that draw frames */
  workerCount?: number
  /** Called for each worker that draws frames, to apply the effects whose runtime is `external` */
  connectExternalEffects?: () => ExternalEffectPorts
}

const MAX_WORKERS = 4

/** Entry point of the engine */
export class Delir {
  public readonly commands: Commands
  public readonly history: History
  public readonly entities: EntityStore
  public readonly preview: Preview
  public readonly spatial: Spatial
  public readonly timeline: Timeline
  public readonly mediaPreview: MediaPreview
  private readonly document = new DelirDocument()
  private readonly plugins = new PluginRegistry()
  private readonly pluginSources = new Map<string, PluginSource>()
  private readonly session: RenderSession
  private readonly saveWorker: WorkerClient<ToSaveWorker, FromSaveWorker>
  private readonly resolveAssetUrl: (path: string) => string
  private readonly workerCount: number
  private readonly connectExternalEffects: DelirOptions['connectExternalEffects']

  /** Fails when the environment doesn't support WebGPU */
  public static async create(options: DelirOptions = {}): Promise<Delir> {
    if (!(await navigator.gpu?.requestAdapter())) throw new RenderingFailedException('WebGPU is not available')
    return new Delir(options)
  }

  private constructor({
    resolveAssetUrl = (path) => path,
    workerCount = Math.max(1, Math.min(MAX_WORKERS, Math.floor(navigator.hardwareConcurrency / 2))),
    connectExternalEffects,
  }: DelirOptions) {
    this.resolveAssetUrl = resolveAssetUrl
    this.workerCount = workerCount
    this.connectExternalEffects = connectExternalEffects
    this.commands = createCommands(this.document)
    this.history = new History(this.document)
    this.session = new RenderSession(this.getSessionOptions())
    this.entities = new EntityStore(this.document, () => this.session.evaluators.getDocument())
    this.preview = new Preview(this.document, this.session, this.entities)
    this.spatial = new Spatial(this.document, this.preview)
    this.timeline = new Timeline(this.document, this.preview)
    this.mediaPreview = new MediaPreview(
      () => this.session.evaluators.getDocument(),
      this.session.resolveAsset,
      this.preview,
    )

    this.saveWorker = new WorkerClient(
      new Worker(new URL('./worker/save.worker.ts', import.meta.url), { type: 'module' }),
    )
    this.saveWorker.post({ type: 'update', update: this.document.encodeState() })
    this.document.onUpdate((update) => this.saveWorker.post({ type: 'update', update }))
  }

  /** Make the changes in the function undoable at once. Nothing is changed when it throws. */
  public transact<Result>(fn: () => Result): Result {
    return this.document.transact(fn)
  }

  /** Replace the project with an empty one, or with the given data */
  public load(data: ProjectData = createEmptyProjectData()) {
    this.preview.setComposition(null)
    this.document.load(data)
    this.history.clear()
    this.mediaPreview.clear()
  }

  /** Open a saved project, including the ones of older versions */
  public async open(bytes: Uint8Array, { assetPaths = {} }: { assetPaths?: Record<string, string> } = {}) {
    const { data } = await this.decode(bytes)
    this.load({ ...data, assets: replacePaths(data.assets, assetPaths) })
  }

  /** Read which files are contained in a project package */
  public async readPackedAssets(bytes: Uint8Array): Promise<PackedAssets | null> {
    return (await this.decode(bytes)).packedAssets
  }

  /** Encode the project as of now without blocking the main thread */
  public async encode(options: EncodeOptions = {}): Promise<Uint8Array<ArrayBuffer>> {
    const message = { type: 'encode', options } as Omit<ToSaveWorker, 'requestId'>
    return (await this.saveWorker.request<'encoded'>(message)).bytes
  }

  /** Add effect plugins, or replace the ones of the same name */
  public registerPlugin(source: PluginSource) {
    this.plugins.register(source)
    this.pluginSources.set(source.packageJson.name, source)
    this.session.registerPlugins([source])
    this.preview.refresh()
  }

  public getPlugins(): PluginSummary[] {
    return this.plugins.getSummaries()
  }

  /** Parameters of an effect plugin, or null when it is missing */
  public getEffectParameters(processor: string): readonly AnyParameterTypeDescriptor[] | null {
    return this.plugins.get(processor)?.parameters ?? null
  }

  /**
   * Create type definitions in TypeScript for editors of the code that runs on a clip
   * @param target Parameter that the expression is for, or null for scripts
   */
  public createExpressionTypeDefinition(clipId: ClipId, target: AnyParameterTypeDescriptor | null): string {
    const clip = this.document.get('clips', clipId)
    const effects = this.document.getChildIds('effects', clipId).map((id) => this.document.get('effects', id)!)
    return createExpressionTypeDefinition({
      clipParams: clip ? CLIP_TYPES[clip.renderer].parameters.properties : [],
      effectParams: Object.fromEntries(
        effects
          .filter(({ referenceName }) => referenceName !== null)
          .map(({ referenceName, processor }) => [referenceName, this.getEffectParameters(processor) ?? []]),
      ),
      target,
    })
  }

  /** Prepare to draw all frames of a composition for a movie. The caller has to destroy it. */
  public createMovieFrames(compositionId: CompositionId, options: RenderOptions): MovieFrames {
    return new MovieFrames(this.getSessionOptions(), compositionId, options)
  }

  /** Release workers and resources of the GPU */
  public destroy() {
    this.preview.destroy()
    this.mediaPreview.destroy()
    this.session.destroy()
    this.saveWorker.destroy()
    this.history.destroy()
    this.document.destroy()
  }

  private getSessionOptions() {
    return {
      document: this.document,
      plugins: this.plugins,
      pluginSources: [...this.pluginSources.values()],
      resolveAssetUrl: this.resolveAssetUrl,
      workerCount: this.workerCount,
      connectExternalEffects: this.connectExternalEffects,
    }
  }

  private async decode(bytes: Uint8Array) {
    const message = { type: 'decode', bytes } as Omit<ToSaveWorker, 'requestId'>
    return (await this.saveWorker.request<'decoded'>(message)).file
  }
}
