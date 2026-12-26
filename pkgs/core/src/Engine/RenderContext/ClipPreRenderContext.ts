import type { Clip } from '../../Entity'
import type { RealParameterValues } from '../ParametersTable'
import type { IRenderContextBase } from './IRenderContextBase'

export interface ClipPreRenderContext<T extends { [paramName: string]: any }>
  extends IRenderContextBase, ClipPreRenderContextAttributes<T> {}

export interface ClipPreRenderContextAttributes<T extends RealParameterValues> {
  clip: Clip
  parameters: T
}
