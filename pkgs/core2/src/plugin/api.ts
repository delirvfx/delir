import { compileTypeScript } from '../evaluator/expression/compileTypeScript'
import { runInSandbox } from '../evaluator/expression/runInSandbox'
import type { ResolvedAsset } from '../params/values'
import type * as values from '../values'
import type { EffectInfo } from './effects'

export * as Exceptions from '../exceptions'
export { default as Type, TypeDescriptor } from '../params/TypeDescriptor'
export * as Values from '../values'
export * from './effects'
export type { ExternalEffectPorts, ExternalEffectRequest, ExternalEffectResponse } from './externalEffect'
export type { FullscreenPass, FullscreenPassDescriptor, GPUEffectHost, PassInput } from './GPUEffectHost'
export type { PluginPackageJson, PluginSource } from './PluginRegistry'

/** The type of value given to the parameter */
export namespace ParamType {
  export type ColorRGB = values.ColorRGB
  export type ColorRGBA = values.ColorRGBA
  export type Bool = boolean
  export type String = string
  export type Number = number
  export type Float = number
  export type Enum = string
  export type Asset = ResolvedAsset | null
  export type Code = values.Expression
}

export const Engine = {
  ExpressionSupport: {
    compileTypeScript,
    runInSandbox,
    createExpressionContext: (context: EffectInfo) => context.expressionContext,
  },
}
