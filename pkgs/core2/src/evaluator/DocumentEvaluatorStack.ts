import type { DocumentReader } from '../document/DelirDocument'
import type { Clip, CompositionId } from '../document/schema'
import type { AssetResolver } from '../params/values'
import type { AnyParameterTypeDescriptor } from '../params/TypeDescriptor'
import { CLIP_TYPES } from '../params/clipTypes'
import type { FrameScene } from './FrameScene'
import { type EntityOverrides, overlayDocument } from './overlayDocument'

export interface EvaluationContext {
  document: DocumentReader
  composition: FrameScene['composition']
  frame: number
  audioBuffer: Float32Array[] | null
  resolveAsset: AssetResolver
  getEffectParameters: EffectParameterLookup
}

/** Parameters of an effect plugin, or null when the plugin is missing */
export type EffectParameterLookup = (processor: string) => readonly AnyParameterTypeDescriptor[] | null

/**
 * A stage that replaces what is shown without changing the document.
 * It must return the same result for the same input, because every worker evaluates on its own.
 */
export interface DocumentEvaluator<State = any> {
  readonly id: string
  /** Stages of a lower priority are closer to the document */
  readonly priority: number
  /** Replace entities. `null` in the map hides an entity. */
  overrideEntities?(state: State): EntityOverrides
  /** Replace the result of the stages below for a frame */
  evaluateScene?(scene: FrameScene, context: EvaluationContext, state: State): FrameScene
}

/** Evaluates frames through stages piled on the document */
export class DocumentEvaluatorStack {
  private readonly stages: DocumentEvaluator[] = []
  private readonly states = new Map<string, unknown>()
  private overlaid: DocumentReader | null = null

  constructor(
    private readonly document: DocumentReader,
    private readonly resolveAsset: AssetResolver,
    private readonly getEffectParameters: EffectParameterLookup,
  ) {}

  public add(evaluator: DocumentEvaluator) {
    this.stages.push(evaluator)
    this.stages.sort((a, b) => a.priority - b.priority)
    this.overlaid = null
  }

  /** Give data to a stage. The stage gets `null` until then. */
  public setState(evaluatorId: string, state: unknown) {
    this.states.set(evaluatorId, state)
    this.overlaid = null
  }

  /** The document with the entities replaced by the stages */
  public getDocument(): DocumentReader {
    this.overlaid ??= this.stages.reduce((below: DocumentReader, stage) => {
      const overrides = stage.overrideEntities?.(this.getState(stage))
      return overrides && overrides.size > 0 ? overlayDocument(below, overrides) : below
    }, this.document)
    return this.overlaid
  }

  public evaluate(
    compositionId: CompositionId,
    frame: number,
    audioBuffer: Float32Array[] | null = null,
    /** Evaluate only the clips that match */
    filter: (clip: Clip) => boolean = () => true,
  ): FrameScene | null {
    const document = this.getDocument()
    const composition = document.get('compositions', compositionId)
    if (!composition) return null

    const scene: FrameScene = {
      composition,
      frame,
      clips: document
        .getChildIds('layers', compositionId)
        .toReversed()
        .flatMap((layerId) => document.findClipsAt(layerId, frame))
        .filter((clip) => Object.hasOwn(CLIP_TYPES, clip.renderer) && filter(clip))
        .map(({ id, renderer, placedFrame }) => ({
          clipId: id,
          renderer,
          frameOnClip: frame - placedFrame,
          params: {},
          effects: [],
          expressionSource: {
            composition,
            frame,
            frameOnClip: frame - placedFrame,
            audioBuffer,
            clipParams: {},
            effectParams: {},
          },
        })),
    }
    const { resolveAsset, getEffectParameters } = this
    const context = { document, composition, frame, audioBuffer, resolveAsset, getEffectParameters }
    return this.stages.reduce(
      (below, stage) => stage.evaluateScene?.(below, context, this.getState(stage)) ?? below,
      scene,
    )
  }

  private getState(stage: DocumentEvaluator) {
    return this.states.get(stage.id) ?? null
  }
}
