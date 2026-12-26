import type { Matrix, Size } from '../../geometry/matrix'
import type { Gpu } from './Gpu'

/** Picture to draw, or a color filling the size */
export type LayerContent =
  | { type: 'texture'; texture: GPUTexture }
  | { type: 'video'; frame: VideoFrame }
  | { type: 'color'; color: [r: number, g: number, b: number, a: number] }

export interface LayerPlacement {
  size: Size
  matrix: Matrix
  opacity: number
}

const createShader = (type: LayerContent['type']) => /* wgsl */ `
struct Layer { linear: vec4f, offset: vec2f, opacity: f32, size: vec2f, targetSize: vec2f, color: vec4f }
@group(0) @binding(0) var<uniform> layer: Layer;
${
  type === 'color'
    ? ''
    : `@group(0) @binding(1) var smoothly: sampler;
@group(0) @binding(2) var image: ${type === 'video' ? 'texture_external' : 'texture_2d<f32>'};`
}

struct Vertex { @builtin(position) position: vec4f, @location(0) uv: vec2f }

@vertex fn vs(@builtin(vertex_index) index: u32) -> Vertex {
  let uv = vec2f(f32(index & 1), f32(index >> 1));
  let local = uv * layer.size;
  let pixel = layer.linear.xy * local.x + layer.linear.zw * local.y + layer.offset;
  return Vertex(vec4f(pixel / layer.targetSize * vec2f(2, -2) + vec2f(-1, 1), 0, 1), uv);
}

fn srgbToLinear(color: vec3f) -> vec3f {
  return select(pow((color + .055) / 1.055, vec3f(2.4)), color / 12.92, color <= vec3f(.04045));
}

@fragment fn fs(vertex: Vertex) -> @location(0) vec4f {
  ${FRAGMENTS[type]}
}`

/**
 * External textures are converted from BT.709 with another curve than the one that Canvas 2D uses for videos.
 * The gamma makes them equal, it was measured on macOS.
 */
const FRAGMENTS: Record<LayerContent['type'], string> = {
  color: 'return layer.color * layer.opacity;',
  texture: 'return textureSample(image, smoothly, vertex.uv) * layer.opacity;',
  video: `let color = textureSampleBaseClampToEdge(image, smoothly, vertex.uv);
  return vec4f(pow(srgbToLinear(saturate(color.rgb)), vec3f(1 / 1.961)), 1) * layer.opacity;`,
}

const PREMULTIPLIED_BLEND: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
  alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
}

/** Draws pictures placed by a transform */
export class Compositor {
  private readonly pipelines = new Map<LayerContent['type'], GPURenderPipeline>()
  private readonly sampler: GPUSampler

  constructor(private readonly gpu: Gpu) {
    this.sampler = gpu.device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
  }

  public draw(pass: GPURenderPassEncoder, target: Size, content: LayerContent, placement: LayerPlacement) {
    const { device, buffers } = this.gpu
    const { size, matrix: m, opacity } = placement
    const pipeline = this.getPipeline(content.type)
    // The order and the paddings follow the layout of `Layer` in the shader
    const uniform = buffers.writeUniform(
      new Float32Array([
        ...[m.a, m.b, m.c, m.d],
        ...[m.e, m.f, opacity, 0],
        ...[size.width, size.height, target.width, target.height],
        ...(content.type === 'color' ? content.color : [0, 0, 0, 0]),
      ]),
    )
    const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: uniform }]
    if (content.type !== 'color') {
      const resource =
        content.type === 'video'
          ? device.importExternalTexture({ source: content.frame })
          : content.texture.createView()
      entries.push({ binding: 1, resource: this.sampler }, { binding: 2, resource })
    }

    pass.setPipeline(pipeline)
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }))
    pass.draw(4)
  }

  private getPipeline(type: LayerContent['type']): GPURenderPipeline {
    const existing = this.pipelines.get(type)
    if (existing) return existing

    const { device, format } = this.gpu
    const module = device.createShaderModule({ code: createShader(type) })
    const pipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module },
      fragment: { module, targets: [{ format, blend: PREMULTIPLIED_BLEND }] },
      primitive: { topology: 'triangle-strip' },
    })
    this.pipelines.set(type, pipeline)
    return pipeline
  }
}
