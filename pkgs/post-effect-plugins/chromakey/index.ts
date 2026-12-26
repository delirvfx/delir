import {
  type FullscreenPass,
  GPUEffectBase,
  type GPUEffectContext,
  type GPUEffectHost,
  type ParamType,
  Type,
  Values,
} from '@delirvfx/core2/plugin'
import clamp from 'lodash/clamp'

interface Params {
  threshold: ParamType.Float
  keyColor: ParamType.ColorRGB
}

const SHADER = /* wgsl */ `
struct Uniforms { keyColor: vec3f, threshold: f32 }
@group(1) @binding(0) var<uniform> uniforms: Uniforms;

@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4f {
  let color = textureSample(delirInput, delirNearestSampler, input.texCoord);
  let straight = select(color.rgb / color.a, vec3f(0), color.a == 0);
  return select(color, vec4f(0), distance(uniforms.keyColor, straight) < uniforms.threshold);
}`

/** Makes the parts similar to a color transparent */
export default class Chromakey extends GPUEffectBase<Params> {
  public static provideParameters() {
    return Type.float('threshold', { label: 'Threshold', defaultValue: () => 1, animatable: true }).colorRgb(
      'keyColor',
      { label: 'Key color', defaultValue: () => new Values.ColorRGB(0, 0, 0), animatable: true },
    )
  }

  private pass: FullscreenPass

  public initialize(host: GPUEffectHost) {
    this.pass = host.compileFullscreenPass({ label: 'Chroma key', wgsl: SHADER })
  }

  public render(context: GPUEffectContext<Params>) {
    const { threshold, keyColor } = context.parameters
    this.pass.draw(context, {
      input: context.source,
      output: context.target,
      uniforms: {
        keyColor: [keyColor.r / 255, keyColor.g / 255, keyColor.b / 255],
        threshold: clamp(threshold, 0, 100) / 100,
      },
    })
  }
}
