import type { Clip } from '../../Entity'
import type { ReferenceableEffectsParams } from '../ExpressionSupport/ExpressionContext'
import type { RealParameterValues } from '../ParametersTable'
import type { IRenderContextBase } from './IRenderContextBase'

export interface ClipRenderContext<T extends { [paramName: string]: any }>
  extends IRenderContextBase, ClipRenderContextAttributes<T> {}

export interface ClipRenderContextAttributes<T extends RealParameterValues> {
  clip: Readonly<Clip>
  parameters: T
  beforeExpressionParameters: T
  clipEffectParams: ReferenceableEffectsParams

  timeOnClip: number
  frameOnClip: number

  // Destinations
  srcCanvas: HTMLCanvasElement | null
  destCanvas: HTMLCanvasElement
  srcAudioBuffer: Float32Array<ArrayBuffer>[] | null
  destAudioBuffer: Float32Array<ArrayBuffer>[]
}
