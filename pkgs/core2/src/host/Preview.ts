import type { ClipPlacement, ParamChange } from '../document/commands/clips'
import { type KeyframePatch, patchKeyframe, resolveValueChange } from '../document/commands/keyframes'
import type { DelirDocument } from '../document/DelirDocument'
import type { ClipId, CompositionId, EffectId, KeyframeId } from '../document/schema'
import type { FrameScene } from '../evaluator/FrameScene'
import { type EntityOverride, type EntityOverrides, getOverrideKey } from '../evaluator/overlayDocument'
import { OVERRIDE_STAGE_ID } from '../evaluator/stages/overrideStage'
import type { Size } from '../geometry/matrix'
import { SpatialIndex } from '../geometry/SpatialIndex'
import type { EntityStore } from './EntityStore'
import { Playback } from './Playback'
import type { RenderSession } from './RenderSession'

export interface PreviewState {
  compositionId: CompositionId | null
  /** Frame to show while not playing, and to begin playing from */
  seekFrame: number
  isPlaying: boolean
  /** Whether the shown picture is older than the state */
  isWaiting: boolean
  error: Error | null
  /** Reasons why effects are missing in the shown picture. The same object is kept while they are the same. */
  effectErrors: ReadonlyMap<EffectId, string>
}

export interface PreviewOverrides {
  params?: readonly ParamChange[]
  placements?: readonly ClipPlacement[]
  keyframes?: readonly { keyframeId: KeyframeId; patch: KeyframePatch }[]
}

/** Receives a picture to show. The receiver has to close it, `null` means nothing to show. */
type ImageListener = (image: VideoFrame | null, composition: Size | null) => void

const NO_EFFECT_ERRORS: ReadonlyMap<EffectId, string> = new Map()
const NO_OVERRIDES: EntityOverrides = new Map()

/** Shows a frame of the document, following edits */
export class Preview {
  private state: PreviewState = {
    compositionId: null,
    seekFrame: 0,
    isPlaying: false,
    isWaiting: false,
    error: null,
    effectErrors: NO_EFFECT_ERRORS,
  }
  private readonly stateListeners = new Set<() => void>()
  private readonly frameListeners = new Set<() => void>()
  private readonly sceneListeners = new Set<() => void>()
  private imageListener: ImageListener | null = null

  private playback: Playback | null = null
  private playingFrame: number | null = null
  private volume = 1
  private ignoreMissingEffect = false

  private overrides: EntityOverrides = NO_OVERRIDES
  private contentSizes: ReadonlyMap<ClipId, Size> = new Map()
  private scene: { scene: FrameScene; index: SpatialIndex } | null | undefined

  /** Kept while overrides change, because dragging needs it on every move */
  private originalScene: { scene: FrameScene; index: SpatialIndex } | null = null

  private isDirty = false
  private isRendering = false

  constructor(
    private readonly document: DelirDocument,
    private readonly session: RenderSession,
    private readonly entities: EntityStore,
  ) {
    document.onChange(() => {
      this.originalScene = null
      this.refresh()
    })
  }

  /** The same object is returned until it changes */
  public getState(): PreviewState {
    return this.state
  }

  public subscribe(listener: () => void): () => void {
    this.stateListeners.add(listener)
    return () => void this.stateListeners.delete(listener)
  }

  /** The frame shown now, which moves while playing */
  public getFrame(): number {
    return this.playingFrame ?? this.state.seekFrame
  }

  public subscribeFrame(listener: () => void): () => void {
    this.frameListeners.add(listener)
    return () => void this.frameListeners.delete(listener)
  }

  /** Set the only receiver of pictures */
  public setImageListener(listener: ImageListener | null) {
    this.imageListener = listener
    if (listener) this.refresh()
  }

  public setComposition(compositionId: CompositionId | null) {
    this.pause()
    this.updateState({ compositionId, seekFrame: 0, effectErrors: NO_EFFECT_ERRORS })
    this.contentSizes = new Map()
    this.notifyFrame()
    this.refresh()
  }

  public seek(frame: number) {
    const composition = this.getComposition()
    if (!composition || this.state.isPlaying) return
    const seekFrame = Math.max(0, Math.min(Math.round(frame), composition.durationFrames))
    if (seekFrame === this.state.seekFrame) return
    this.updateState({ seekFrame })
    this.notifyFrame()
    this.refresh()
  }

  /** Play from the current frame repeatedly */
  public play() {
    const composition = this.getComposition()
    if (!composition || this.state.isPlaying) return
    this.updateState({ isPlaying: true, error: null })
    this.playback = new Playback(
      this.session,
      composition.id,
      composition,
      this.state.seekFrame % composition.durationFrames,
      this.getRenderOptions(),
      {
        onFrame: ({ image, contentSizes, effectErrors }, frame) => {
          this.contentSizes = contentSizes
          this.updateEffectErrors(effectErrors)
          this.playingFrame = frame
          this.showImage(image, composition)
          this.notifyFrame()
        },
        onError: (error) => {
          this.pause()
          this.updateState({ error })
        },
      },
      this.volume,
    )
  }

  /** Stop playing and return to the frame where it began */
  public pause() {
    if (!this.playback) return
    this.playback.stop()
    this.playback = null
    this.playingFrame = null
    this.updateState({ isPlaying: false })
    this.notifyFrame()
    this.refresh()
  }

  /** Set the volume from 0 to 1 */
  public setVolume(volume: number) {
    this.volume = volume
    this.playback?.setVolume(volume)
  }

  public setIgnoreMissingEffect(ignore: boolean) {
    this.ignoreMissingEffect = ignore
    this.refresh()
  }

  /** Show values and placements being edited, without changing the document */
  public setOverrides({ params = [], placements = [], keyframes = [] }: PreviewOverrides) {
    const overrides = new Map<string, EntityOverride>()
    for (const { clipId, ...change } of params) {
      const entity = resolveValueChange(this.document, { ownerId: clipId, ...change })
      overrides.set(getOverrideKey('keyframes', entity.id), { table: 'keyframes', id: entity.id, entity })
    }
    for (const { clipId, ...placement } of placements) {
      const clip = this.document.get('clips', clipId)
      if (!clip) continue
      overrides.set(getOverrideKey('clips', clipId), { table: 'clips', id: clipId, entity: { ...clip, ...placement } })
    }
    for (const { keyframeId, patch } of keyframes) {
      const keyframe = this.document.get('keyframes', keyframeId)
      if (!keyframe) continue
      const entity = patchKeyframe(keyframe, patch)
      overrides.set(getOverrideKey('keyframes', keyframeId), { table: 'keyframes', id: keyframeId, entity })
    }
    this.replaceOverrides(overrides)
  }

  public clearOverrides() {
    if (this.overrides !== NO_OVERRIDES) this.replaceOverrides(NO_OVERRIDES)
  }

  /** What is on the shown frame, or null when it can't be evaluated */
  public getScene(): { scene: FrameScene; index: SpatialIndex } | null {
    if (this.scene === undefined) this.scene = this.evaluateScene()
    return this.scene
  }

  /** What is on the shown frame before applying overrides */
  public getOriginalScene(): { scene: FrameScene; index: SpatialIndex } | null {
    if (this.overrides === NO_OVERRIDES) return this.getScene()
    this.originalScene ??= this.evaluateWithoutOverrides()
    return this.originalScene
  }

  public subscribeScene(listener: () => void): () => void {
    this.sceneListeners.add(listener)
    return () => void this.sceneListeners.delete(listener)
  }

  /** Draw the frame again */
  public refresh() {
    if (this.state.compositionId && !this.getComposition()) {
      this.setComposition(null)
      return
    }
    this.invalidateScene()
    if (!this.state.isPlaying) void this.render()
  }

  public destroy() {
    this.playback?.stop()
    this.imageListener = null
  }

  /**
   * Draw one frame at a time. Requests during the drawing are joined into the latest one,
   * because cancelling every time would never complete a picture while editing continues.
   */
  private async render() {
    this.isDirty = true
    if (this.isRendering) return

    this.isRendering = true
    while (this.isDirty) {
      this.isDirty = false
      const composition = this.getComposition()
      if (!composition || !this.imageListener) {
        this.showImage(null, null)
        break
      }

      this.updateState({ isWaiting: true })
      try {
        const target = { compositionId: composition.id, frame: this.state.seekFrame }
        const drawn = await this.session.render(target, this.getRenderOptions())
        if (!drawn) continue
        if (this.state.isPlaying || this.getComposition()?.id !== composition.id) {
          drawn.image.close()
          continue
        }
        this.contentSizes = drawn.contentSizes
        this.originalScene = null
        this.showImage(drawn.image, composition)
        this.invalidateScene()
        this.updateState({ error: null })
        this.updateEffectErrors(drawn.effectErrors)
      } catch (error) {
        // An edit made while drawing can already have fixed it
        if (!this.isDirty) this.updateState({ error })
      }
    }
    this.isRendering = false
    this.updateState({ isWaiting: false })
  }

  private showImage(image: VideoFrame | null, composition: Size | null) {
    if (this.imageListener) this.imageListener(image, composition)
    else image?.close()
  }

  private evaluateScene() {
    const { compositionId } = this.state
    if (!compositionId) return null
    try {
      const scene = this.session.evaluators.evaluate(compositionId, this.getFrame())
      return scene && { scene, index: new SpatialIndex(scene, this.contentSizes) }
    } catch {
      // The error is reported by drawing the frame
      return null
    }
  }

  private evaluateWithoutOverrides() {
    const { evaluators } = this.session
    evaluators.setState(OVERRIDE_STAGE_ID, null)
    const scene = this.evaluateScene()
    evaluators.setState(OVERRIDE_STAGE_ID, this.overrides)
    return scene
  }

  private replaceOverrides(overrides: EntityOverrides) {
    const previous = this.overrides
    this.overrides = overrides
    this.session.setOverrides(overrides)
    this.entities.notifyOverrides(previous, overrides)
    this.refresh()
  }

  private getComposition() {
    const { compositionId } = this.state
    return compositionId === null ? null : this.document.get('compositions', compositionId)
  }

  private getRenderOptions() {
    return {
      ignoreMissingEffect: this.ignoreMissingEffect,
      skipFailedExternalEffect: true,
      isTransparent: false,
    }
  }

  private updateEffectErrors(effectErrors: ReadonlyMap<EffectId, string>) {
    const { effectErrors: previous } = this.state
    const isSame =
      effectErrors.size === previous.size && [...effectErrors].every(([id, error]) => previous.get(id) === error)
    if (!isSame) this.updateState({ effectErrors })
  }

  private invalidateScene() {
    this.scene = undefined
    for (const listener of this.sceneListeners) listener()
  }

  private notifyFrame() {
    this.scene = undefined
    this.originalScene = null
    for (const listener of this.frameListeners) listener()
  }

  private updateState(patch: Partial<PreviewState>) {
    const isChanged = Object.entries(patch).some(([key, value]) => this.state[key as keyof PreviewState] !== value)
    if (!isChanged) return
    this.state = { ...this.state, ...patch }
    for (const listener of this.stateListeners) listener()
  }
}
