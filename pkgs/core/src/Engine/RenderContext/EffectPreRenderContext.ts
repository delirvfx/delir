import type { Effect } from '../../Entity'
import type { ReferenceableEffectsParams } from '../ExpressionSupport/ExpressionContext'
import type { RealParameterValues } from '../ParametersTable'
import type { IRenderContextBase } from './IRenderContextBase'

export interface EffectPreRenderContext<T extends { [paramName: string]: any }>
  extends IRenderContextBase, EffectPreRenderContextAttributes<T> {}

export interface EffectPreRenderContextAttributes<T extends RealParameterValues> {
  effect: Effect
  parameters: T
  clipEffectParams: ReferenceableEffectsParams
}
