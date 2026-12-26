import {
  type FullscreenPass,
  GPUEffectBase,
  type GPUEffectContext,
  type GPUEffectHost,
  type ParamType,
  type RequiredFramesInput,
  Type,
} from '@delirvfx/core2/plugin'
import clamp from 'lodash/clamp'
import { compileOpacityPass } from '../compileOpacityPass'

interface Params {
  framerate: ParamType.Number
  opacity: ParamType.Float
}

const getHeldFrame = ({ frameOnClip, framerate, parameters }: RequiredFramesInput<Params>) => {
  const interval = framerate / clamp(parameters.framerate, 1, framerate)
  // The epsilon keeps a boundary in its own interval even if the division isn't exact
  return Math.ceil(Math.floor(frameOnClip / interval + 1e-6) * interval - 1e-6)
}

/** Lowers the framerate of the picture */
export default class TimePosterization extends GPUEffectBase<Params> {
  public static provideParameters() {
    // prettier-ignore
    return Type
      .number('framerate', { label: 'Framerate', defaultValue: () => 24, animatable: false })
      .float('opacity', { label: 'Opacity', defaultValue: () => 100, animatable: true })
  }

  private pass: FullscreenPass

  public requiredFrames(input: RequiredFramesInput<Params>) {
    return [getHeldFrame(input)]
  }

  public initialize(host: GPUEffectHost) {
    this.pass = compileOpacityPass(host)
  }

  public render(context: GPUEffectContext<Params>) {
    this.pass.draw(context, {
      input: context.frames.get(getHeldFrame(context))!,
      output: context.target,
      uniforms: { opacity: clamp(context.parameters.opacity, 0, 100) / 100 },
    })
  }
}
