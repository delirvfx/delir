import {
  type FullscreenPass,
  GPUEffectBase,
  type GPUEffectContext,
  type GPUEffectHost,
  type ParamType,
  Type,
} from '@delirvfx/core2/plugin'

interface Params {
  xRepeat: ParamType.Number
  yRepeat: ParamType.Number
  xOffset: ParamType.Float
  yOffset: ParamType.Float
}

const SHADER = /* wgsl */ `
struct Uniforms { repeats: vec2f, offset: vec2f }
@group(1) @binding(0) var<uniform> uniforms: Uniforms;

@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4f {
  let uv = input.texCoord * uniforms.repeats + delirCompositionToUv(uniforms.offset);
  return textureSample(delirInput, delirNearestSampler, fract(uv));
}`

/** Fills the picture with copies of itself */
export default class RepeatTile extends GPUEffectBase<Params> {
  public static provideParameters() {
    // prettier-ignore
    return Type
      .float('xRepeat', { label: 'X repeat', defaultValue: () => 2, animatable: true })
      .float('yRepeat', { label: 'Y repeat', defaultValue: () => 2, animatable: true })
      .float('xOffset', { label: 'Offset X(px)', defaultValue: () => 0, animatable: true})
      .float('yOffset', { label: 'Offset Y(px)', defaultValue: () => 0, animatable: true})
  }

  private pass: FullscreenPass

  public initialize(host: GPUEffectHost) {
    this.pass = host.compileFullscreenPass({ label: 'Repeat tile', wgsl: SHADER })
  }

  public render(context: GPUEffectContext<Params>) {
    const { xRepeat, yRepeat, xOffset, yOffset } = context.parameters
    this.pass.draw(context, {
      input: context.source,
      output: context.target,
      uniforms: { repeats: [xRepeat, yRepeat], offset: [xOffset, yOffset] },
    })
  }
}
