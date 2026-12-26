import type { ClipId, Composition, EffectId, RendererId } from '../document/schema'
import type { RuntimeValues } from '../params/values'
import type { ExpressionSource } from './expression/createExpressionContext'

export type CompositionInfo = Omit<Composition, 'order' | 'name'>

export interface EvaluatedEffect {
  effectId: EffectId
  processor: string
  params: RuntimeValues
}

export interface EvaluatedClip {
  clipId: ClipId
  renderer: RendererId
  frameOnClip: number
  params: RuntimeValues
  effects: EvaluatedEffect[]
  /** What the scripts of the clip and its effects can refer to */
  expressionSource: ExpressionSource
}

/** Everything needed to draw a frame */
export interface FrameScene {
  composition: CompositionInfo
  frame: number
  /** From the back to the front */
  clips: EvaluatedClip[]
}
