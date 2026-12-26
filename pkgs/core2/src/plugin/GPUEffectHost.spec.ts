import type { GPUEffectContext } from './effects'
import { GPUEffectHost } from './GPUEffectHost'
import { EFFECT_PRELUDE_WGSL } from './prelude.wgsl'

vi.stubGlobal('GPUShaderStage', { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 })
vi.stubGlobal('GPUTextureUsage', { TEXTURE_BINDING: 4 })

const createTexture = (width = 1, height = 1) => ({ width, height, createView: () => ({}) }) as unknown as GPUTexture

const createHost = () => {
  const device = {
    createShaderModule: vi.fn(),
    createBindGroupLayout: vi.fn((descriptor) => descriptor),
    createPipelineLayout: vi.fn((descriptor) => descriptor),
    createRenderPipeline: vi.fn(),
    createSampler: vi.fn(),
    createTexture: vi.fn(() => createTexture()),
    createBindGroup: vi.fn(),
  }
  return { device, host: new GPUEffectHost(device as unknown as GPUDevice, 'bgra8unorm') }
}

const createContext = () => {
  const written: number[][] = []
  const pass = { setPipeline: vi.fn(), setBindGroup: vi.fn(), draw: vi.fn(), end: vi.fn() }
  const context = {
    source: createTexture(1280, 720),
    width: 1280,
    height: 720,
    frameOnClip: 15,
    timeOnClip: 0.5,
    encoder: { beginRenderPass: () => pass },
    createUniform: (data: ArrayBuffer | Float32Array) => written.push([...new Float32Array(data as ArrayBuffer)]),
  }
  return { context: context as unknown as GPUEffectContext, written, pass }
}

describe('Prelude', () => {
  // Distributed effects depend on this text. Raise the ABI version instead of changing what exists.
  it('Should keep the declarations of ABI version 1', () => {
    expect(EFFECT_PRELUDE_WGSL.match(/^(@group.*;|struct \w+|.*fn .*(?=\{)|\s+[\w@() ]+: vec\d?f,|\s+\w+: f32,)/gm))
      .toMatchInlineSnapshot(`
      [
        "struct DelirFrame",
        "  sourceSize: vec2f,",
        "  outputSize: vec2f,",
        "  compositionSize: vec2f,",
        "  frameOnClip: f32,",
        "  timeOnClip: f32,",
        "@group(0) @binding(0) var<uniform> delirFrame: DelirFrame;",
        "@group(0) @binding(1) var delirInput: texture_2d<f32>;",
        "@group(0) @binding(2) var delirLinearSampler: sampler;",
        "@group(0) @binding(3) var delirNearestSampler: sampler;",
        "struct VertexOutput",
        "  @builtin(position) position: vec4f,",
        "  @location(0) texCoord: vec2f,",
        "@vertex fn vertexMain(@builtin(vertex_index) vertexIndex: u32) -> VertexOutput ",
        "fn delirUvToComposition(uv: vec2f) -> vec2f ",
        "fn delirCompositionToUv(point: vec2f) -> vec2f ",
        "fn delirFragToComposition(position: vec4f) -> vec2f ",
      ]
    `)
  })
})

describe('GPUEffectHost', () => {
  it('Should refuse the group reserved for the engine', () => {
    const { host } = createHost()
    expect(() => host.compileShader('Test', '@group(3) @binding(0) var a: sampler;')).toThrow('reserved')
  })

  it('Should place uniforms by name with paddings', () => {
    const { host } = createHost()
    const { context, written, pass } = createContext()
    const fullscreenPass = host.compileFullscreenPass({
      label: 'Test',
      wgsl: `struct Uniforms { threshold: f32, keyColor: vec3f }
      @group(1) @binding(0) var<uniform> uniforms: Uniforms;
      @fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4f { return vec4f(0); }`,
    })
    fullscreenPass.draw(context, {
      input: context.source,
      output: createTexture(640, 360),
      uniforms: { threshold: 0.5, keyColor: [1, 2, 3] },
    })

    expect(written).toEqual([
      [0.5, 0, 0, 0, 1, 2, 3, 0],
      [1280, 720, 640, 360, 1280, 720, 15, 0.5],
    ])
    expect(pass.setBindGroup.mock.calls.map(([group]) => group)).toEqual([0, 1])
  })

  it('Should put textures from binding 1, and storage after them', () => {
    const { host, device } = createHost()
    const wgsl = '@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4f { return vec4f(0); }'
    host.compileFullscreenPass({ label: 'Test', wgsl, textures: ['float', 'unfilterable-float'], storage: true })

    const { entries } = device.createBindGroupLayout.mock.lastCall![0]
    expect(entries).toEqual([
      { binding: 1, visibility: 2, texture: { sampleType: 'float' } },
      { binding: 2, visibility: 2, texture: { sampleType: 'unfilterable-float' } },
      { binding: 3, visibility: 2, buffer: { type: 'read-only-storage' } },
    ])
  })

  it('Should refuse to read the texture that a pass writes', () => {
    const { host } = createHost()
    const { context } = createContext()
    const wgsl = '@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4f { return vec4f(0); }'
    const fullscreenPass = host.compileFullscreenPass({ label: 'Test', wgsl })
    expect(() => fullscreenPass.draw(context, { input: context.source, output: context.source })).toThrow('read')
  })
})
