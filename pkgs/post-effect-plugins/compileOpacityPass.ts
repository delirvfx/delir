import type { GPUEffectHost } from '@delirvfx/core2/plugin'

/** Compile a pass that shows a picture as is, with an opacity */
export const compileOpacityPass = (host: GPUEffectHost) =>
  host.compileFullscreenPass({
    label: 'Opacity',
    wgsl: /* wgsl */ `
struct Uniforms { opacity: f32 }
@group(1) @binding(0) var<uniform> uniforms: Uniforms;

@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4f {
  return textureSample(delirInput, delirNearestSampler, input.texCoord) * uniforms.opacity;
}`,
  })
