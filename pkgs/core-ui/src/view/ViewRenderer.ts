import type { Size, Viewport } from '@delirvfx/core2/geometry'
import { type ShapeBuffer, VERTEX_BYTES } from './ShapeBuffer'

/** Smooths the edges of shapes */
const SAMPLE_COUNT = 4

const PICTURE_SHADER = /* wgsl */ `
// Position and size of the picture on the canvas, from 0 to 1
@group(0) @binding(0) var<uniform> area: vec4f;
@group(0) @binding(1) var smoothly: sampler;
@group(0) @binding(2) var picture: texture_external;

struct Vertex { @builtin(position) position: vec4f, @location(0) uv: vec2f }

@vertex fn vs(@builtin(vertex_index) index: u32) -> Vertex {
  let uv = vec2f(f32(index & 1), f32(index >> 1));
  return Vertex(vec4f((area.xy + uv * area.zw) * vec2f(2, -2) + vec2f(-1, 1), 0, 1), uv);
}

@fragment fn fs(vertex: Vertex) -> @location(0) vec4f {
  return vec4f(textureSampleBaseClampToEdge(picture, smoothly, vertex.uv).rgb, 1);
}`

const SHAPE_SHADER = /* wgsl */ `
@group(0) @binding(0) var<uniform> canvasSize: vec4f;

struct Vertex { @builtin(position) position: vec4f, @location(0) color: vec4f }

@vertex fn vs(@location(0) position: vec2f, @location(1) color: vec4f) -> Vertex {
  return Vertex(vec4f(position / canvasSize.xy * vec2f(2, -2) + vec2f(-1, 1), 0, 1), color);
}

@fragment fn fs(vertex: Vertex) -> @location(0) vec4f {
  return vertex.color;
}`

export interface ViewContent {
  picture: { image: VideoFrame; composition: Size } | null
  viewport: Viewport
  /** Drawn over the picture, in CSS pixels */
  shapes: ShapeBuffer
}

/** Draws the picture and shapes into one canvas */
export class ViewRenderer {
  private readonly context: GPUCanvasContext
  private readonly picturePipeline: GPURenderPipeline
  private readonly shapePipeline: GPURenderPipeline
  private readonly areaBuffer: GPUBuffer
  private readonly canvasSizeBuffer: GPUBuffer
  private readonly sampler: GPUSampler
  private vertexBuffer: GPUBuffer | null = null
  private multisampled: GPUTexture | null = null

  constructor(
    private readonly device: GPUDevice,
    private readonly canvas: HTMLCanvasElement,
  ) {
    const format = navigator.gpu.getPreferredCanvasFormat()
    this.context = canvas.getContext('webgpu')!
    this.context.configure({ device, format, alphaMode: 'premultiplied' })

    const multisample = { count: SAMPLE_COUNT }
    const pictureModule = device.createShaderModule({ code: PICTURE_SHADER })
    this.picturePipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: pictureModule },
      fragment: { module: pictureModule, targets: [{ format }] },
      primitive: { topology: 'triangle-strip' },
      multisample,
    })

    const shapeModule = device.createShaderModule({ code: SHAPE_SHADER })
    const blend = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } as const
    this.shapePipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: {
        module: shapeModule,
        buffers: [
          {
            arrayStride: VERTEX_BYTES,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x2' },
              { shaderLocation: 1, offset: 8, format: 'float32x4' },
            ],
          },
        ],
      },
      fragment: { module: shapeModule, targets: [{ format, blend: { color: blend, alpha: blend } }] },
      multisample,
    })

    const createUniform = () =>
      device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    this.areaBuffer = createUniform()
    this.canvasSizeBuffer = createUniform()
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
  }

  /** `size` is the size of the canvas in CSS pixels */
  public draw({ picture, viewport, shapes }: ViewContent, size: Size) {
    const { device } = this
    const target = this.context.getCurrentTexture()
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: this.getMultisampledView(target),
          resolveTarget: target.createView(),
          loadOp: 'clear',
          storeOp: 'discard',
        },
      ],
    })

    if (picture) {
      const { image, composition } = picture
      device.queue.writeBuffer(
        this.areaBuffer,
        0,
        new Float32Array([
          viewport.x / size.width,
          viewport.y / size.height,
          (composition.width * viewport.scale) / size.width,
          (composition.height * viewport.scale) / size.height,
        ]),
      )
      pass.setPipeline(this.picturePipeline)
      pass.setBindGroup(
        0,
        device.createBindGroup({
          layout: this.picturePipeline.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: this.areaBuffer },
            { binding: 1, resource: this.sampler },
            { binding: 2, resource: device.importExternalTexture({ source: image }) },
          ],
        }),
      )
      pass.draw(4)
    }

    const vertices = shapes.toArray()
    if (vertices.length > 0) {
      const vertexBuffer = this.getVertexBuffer(vertices.byteLength)
      device.queue.writeBuffer(vertexBuffer, 0, vertices)
      device.queue.writeBuffer(this.canvasSizeBuffer, 0, new Float32Array([size.width, size.height, 0, 0]))
      pass.setPipeline(this.shapePipeline)
      pass.setBindGroup(
        0,
        device.createBindGroup({
          layout: this.shapePipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: this.canvasSizeBuffer }],
        }),
      )
      pass.setVertexBuffer(0, vertexBuffer)
      pass.draw(vertices.byteLength / VERTEX_BYTES)
    }

    pass.end()
    device.queue.submit([encoder.finish()])
  }

  public destroy() {
    this.context.unconfigure()
    this.canvas.remove()
    this.vertexBuffer?.destroy()
    this.multisampled?.destroy()
    this.areaBuffer.destroy()
    this.canvasSizeBuffer.destroy()
  }

  private getVertexBuffer(byteLength: number) {
    if (this.vertexBuffer && this.vertexBuffer.size >= byteLength) return this.vertexBuffer
    this.vertexBuffer?.destroy()
    this.vertexBuffer = this.device.createBuffer({
      size: byteLength * 2,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    })
    return this.vertexBuffer
  }

  private getMultisampledView({ width, height, format }: GPUTexture) {
    if (this.multisampled?.width !== width || this.multisampled.height !== height) {
      this.multisampled?.destroy()
      this.multisampled = this.device.createTexture({
        size: [width, height],
        format,
        sampleCount: SAMPLE_COUNT,
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      })
    }
    return this.multisampled.createView()
  }
}
