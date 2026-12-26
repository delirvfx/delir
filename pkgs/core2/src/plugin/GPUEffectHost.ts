import { makeShaderDataDefinitions, makeStructuredView, type StructuredView } from 'webgpu-utils'
import type { GPUEffectContext } from './effects'
import { EFFECT_PRELUDE_WGSL } from './prelude.wgsl'

/** Version of the contract that effects are written for: the prelude, `GPUEffectHost` and `GPUEffectContext` */
export const EFFECT_ABI_VERSION = 1

export interface FullscreenPassDescriptor {
  label: string
  /**
   * Declares `fragmentMain`, and `@group(1) @binding(0) var<uniform> uniforms` when the pass has values.
   * The prelude is put before it.
   */
  wgsl: string
  /** Format of the output when it is not the one of the pictures */
  format?: GPUTextureFormat
  /** Sample types of the textures at `@group(1)`, from binding 1 on */
  textures?: readonly GPUTextureSampleType[]
  /** Whether a read-only storage buffer follows the textures */
  storage?: boolean
  /** Layout of the bind group that the effect makes by itself, for `@group(2)` */
  bindGroupLayout?: GPUBindGroupLayout
}

export interface PassInput {
  /** Missing when the pass reads no picture */
  input?: GPUTexture
  output: GPUTexture
  /** Values by the name of the member. The ones left out are 0. */
  uniforms?: Record<string, unknown>
  textures?: readonly GPUTexture[]
  storage?: BufferSource
  /** For `@group(2)` */
  bindGroup?: GPUBindGroup
}

/** What effects make their resources of the GPU with */
export class GPUEffectHost {
  /** Layout of `@group(0)`, which every pipeline has to begin with */
  public readonly frameBindGroupLayout: GPUBindGroupLayout
  private readonly linearSampler: GPUSampler
  private readonly nearestSampler: GPUSampler
  /** Bound when a pass has no input */
  private readonly placeholder: GPUTexture

  constructor(
    public readonly device: GPUDevice,
    /** Format of all pictures given to effects */
    public readonly format: GPUTextureFormat,
  ) {
    const visibility = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE
    this.frameBindGroupLayout = device.createBindGroupLayout({
      label: 'Effect frame',
      entries: [
        { binding: 0, visibility, buffer: { type: 'uniform' } },
        { binding: 1, visibility, texture: { sampleType: 'float' } },
        { binding: 2, visibility, sampler: { type: 'filtering' } },
        { binding: 3, visibility, sampler: { type: 'filtering' } },
      ],
    })
    this.linearSampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
    this.nearestSampler = device.createSampler()
    this.placeholder = device.createTexture({ size: [1, 1], format, usage: GPUTextureUsage.TEXTURE_BINDING })
  }

  /** Compile a shader that begins with the prelude, for a pipeline that the effect makes by itself */
  public compileShader(label: string, wgsl: string): GPUShaderModule {
    if (/@group\(\s*3\s*\)/.test(wgsl)) throw new Error(`${label}: @group(3) is reserved for the engine`)
    return this.device.createShaderModule({ label, code: EFFECT_PRELUDE_WGSL + wgsl })
  }

  public compileFullscreenPass(descriptor: FullscreenPassDescriptor): FullscreenPass {
    return new FullscreenPass(this, descriptor)
  }

  /** Create `@group(0)` of a pass */
  public createFrameBindGroup(
    { source, width, height, frameOnClip, timeOnClip, createUniform }: GPUEffectContext,
    { input, output }: Pick<PassInput, 'input' | 'output'>,
  ): GPUBindGroup {
    if (input === output) throw new Error('A pass cannot read the texture that it writes')
    const { width: sourceWidth, height: sourceHeight } = input ?? source
    // In the order of `DelirFrame`
    const frame = new Float32Array([
      ...[sourceWidth, sourceHeight],
      ...[output.width, output.height],
      ...[width, height],
      frameOnClip,
      timeOnClip,
    ])
    return this.device.createBindGroup({
      layout: this.frameBindGroupLayout,
      entries: [
        { binding: 0, resource: createUniform(frame) },
        { binding: 1, resource: (input ?? this.placeholder).createView() },
        { binding: 2, resource: this.linearSampler },
        { binding: 3, resource: this.nearestSampler },
      ],
    })
  }
}

/** A pass that calculates the color of each pixel. It can be drawn any number of times. */
export class FullscreenPass {
  private readonly pipeline: GPURenderPipeline
  private readonly layout: GPUBindGroupLayout
  private readonly uniformView: StructuredView | null

  constructor(
    private readonly host: GPUEffectHost,
    { label, wgsl, format = host.format, textures = [], storage = false, bindGroupLayout }: FullscreenPassDescriptor,
  ) {
    const { device } = host
    const module = host.compileShader(label, wgsl)
    const definition = makeShaderDataDefinitions(EFFECT_PRELUDE_WGSL + wgsl).uniforms.uniforms
    this.uniformView = definition ? makeStructuredView(definition) : null

    const visibility = GPUShaderStage.FRAGMENT
    const entries: GPUBindGroupLayoutEntry[] = textures.map((sampleType, index) => ({
      binding: 1 + index,
      visibility,
      texture: { sampleType },
    }))
    if (this.uniformView) entries.push({ binding: 0, visibility, buffer: { type: 'uniform' } })
    if (storage) entries.push({ binding: 1 + textures.length, visibility, buffer: { type: 'read-only-storage' } })
    this.layout = device.createBindGroupLayout({ label, entries })

    const bindGroupLayouts = [host.frameBindGroupLayout, this.layout]
    if (bindGroupLayout) bindGroupLayouts.push(bindGroupLayout)
    this.pipeline = device.createRenderPipeline({
      label,
      layout: device.createPipelineLayout({ bindGroupLayouts }),
      vertex: { module, entryPoint: 'vertexMain' },
      fragment: { module, entryPoint: 'fragmentMain', targets: [{ format }] },
    })
  }

  /** Record the pass. It replaces the whole content of `output`. */
  public draw(context: GPUEffectContext, passInput: PassInput) {
    const { output, uniforms = {}, textures = [], storage, bindGroup } = passInput
    const entries: GPUBindGroupEntry[] = textures.map((texture, index) => ({
      binding: 1 + index,
      resource: texture.createView(),
    }))
    if (this.uniformView) {
      new Uint8Array(this.uniformView.arrayBuffer).fill(0)
      this.uniformView.set(uniforms)
      entries.push({ binding: 0, resource: context.createUniform(this.uniformView.arrayBuffer) })
    }
    if (storage) entries.push({ binding: 1 + textures.length, resource: context.createStorage(storage) })

    const frameBindGroup = this.host.createFrameBindGroup(context, passInput)
    const passBindGroup = this.host.device.createBindGroup({ layout: this.layout, entries })
    const pass = context.encoder.beginRenderPass({
      colorAttachments: [{ view: output.createView(), loadOp: 'clear', storeOp: 'store' }],
    })
    pass.setPipeline(this.pipeline)
    pass.setBindGroup(0, frameBindGroup)
    pass.setBindGroup(1, passBindGroup)
    if (bindGroup) pass.setBindGroup(2, bindGroup)
    pass.draw(3)
    pass.end()
  }
}
