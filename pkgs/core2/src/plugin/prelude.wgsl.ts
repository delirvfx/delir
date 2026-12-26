/**
 * Declarations that every shader of effects starts with.
 *
 * External effects are written against this text, so within one ABI version `DelirFrame` and `@group(0)` only grow
 * at their end, and nothing changes its number, type, name or result. Names added later begin with `delir` or `Delir`.
 * Positions on the composition are in pixels from its top left corner, and colors are premultiplied by alpha.
 */
export const EFFECT_PRELUDE_WGSL = /* wgsl */ `
struct DelirFrame {
  // Texels of the input
  sourceSize: vec2f,
  // Texels of the texture that this pass writes
  outputSize: vec2f,
  compositionSize: vec2f,
  // From the beginning of the clip
  frameOnClip: f32,
  timeOnClip: f32,
}

@group(0) @binding(0) var<uniform> delirFrame: DelirFrame;
@group(0) @binding(1) var delirInput: texture_2d<f32>;
@group(0) @binding(2) var delirLinearSampler: sampler;
@group(0) @binding(3) var delirNearestSampler: sampler;

struct VertexOutput {
  @builtin(position) position: vec4f,
  @location(0) texCoord: vec2f,
}

@vertex fn vertexMain(@builtin(vertex_index) vertexIndex: u32) -> VertexOutput {
  let texCoord = vec2f(f32((vertexIndex & 1u) << 1u), f32(vertexIndex & 2u));
  return VertexOutput(vec4f(texCoord * vec2f(2, -2) + vec2f(-1, 1), 0, 1), texCoord);
}

fn delirUvToComposition(uv: vec2f) -> vec2f {
  return uv * delirFrame.compositionSize;
}

fn delirCompositionToUv(point: vec2f) -> vec2f {
  return point / delirFrame.compositionSize;
}

fn delirFragToComposition(position: vec4f) -> vec2f {
  return delirUvToComposition(position.xy / delirFrame.outputSize);
}
`
