import {
  type FullscreenPass,
  GPUEffectBase,
  type GPUEffectContext,
  type GPUEffectHost,
  type ParamType,
  Type,
} from '@delirvfx/core2/plugin'
import clamp from 'lodash/clamp'
import { compileOpacityPass } from '../compileOpacityPass'

interface Params {
  opacity: ParamType.Float
}

/** Stops the time at the beginning of the clip */
export default class TheWorld extends GPUEffectBase<Params> {
  public static provideParameters() {
    return Type.float('opacity', { label: 'Opacity', defaultValue: () => 100, animatable: true })
  }

  private pass: FullscreenPass

  public requiredFrames() {
    return [0]
  }

  public initialize(host: GPUEffectHost) {
    this.pass = compileOpacityPass(host)
  }

  public render(context: GPUEffectContext<Params>) {
    this.pass.draw(context, {
      input: context.frames.get(0)!,
      output: context.target,
      uniforms: { opacity: clamp(context.parameters.opacity, 0, 100) / 100 },
    })
  }
}
