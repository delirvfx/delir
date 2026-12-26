import type { AnyParameterTypeDescriptor } from '../params/TypeDescriptor'
import { TypeDescriptor } from '../params/TypeDescriptor'
import type { createExpressionContext } from '../evaluator/expression/createExpressionContext'
import type { GPUEffectHost } from './GPUEffectHost'
import type WebGLContext from '../renderer/02_effects/WebGLContext'

export interface EffectInfo<Params = any> {
  effect: { id: string }
  width: number
  height: number
  framerate: number
  durationFrames: number
  /** Frame and time on the composition */
  frame: number
  time: number
  /** Frame and time from the beginning of the clip */
  frameOnClip: number
  timeOnClip: number
  parameters: Params
  /** Variables that scripts of the effect can use, which are the same as those of expressions */
  expressionContext: ReturnType<typeof createExpressionContext>
}

export interface RequiredFramesInput<Params = any> {
  frameOnClip: number
  framerate: number
  parameters: Params
}

export interface EffectPreRenderContext<Params = any> extends EffectInfo<Params> {
  gl: WebGLContext
}

export interface EffectRenderContext<Params = any> extends EffectPreRenderContext<Params> {
  /** The same canvas as `destCanvas` */
  srcCanvas: OffscreenCanvas
  destCanvas: OffscreenCanvas
}

/** Effect that draws with Canvas 2D or WebGL */
export abstract class PostEffectBase<Params = any> {
  public static provideParameters(): TypeDescriptor {
    return new TypeDescriptor()
  }

  public abstract initialize(context: EffectPreRenderContext<Params>): Promise<void>

  public abstract render(context: EffectRenderContext<Params>): Promise<void>
}

export interface GPUEffectContext<Params = any> extends EffectInfo<Params> {
  device: GPUDevice
  /** Record commands here. The effect must not submit them. */
  encoder: GPUCommandEncoder
  /** Picture before the effect, whose colors are premultiplied by alpha */
  source: GPUTexture
  /** Texture to draw the result into, always different from `source` */
  target: GPUTexture
  /** Pictures at the frames that `requiredFrames` returned, by the frame on the clip */
  frames: ReadonlyMap<number, GPUTexture>
  /** Create a uniform that is usable only for this frame */
  createUniform(data: BufferSource): GPUBufferBinding
  /** Create a read-only storage that is usable only for this frame */
  createStorage(data: BufferSource): GPUBufferBinding
  /** Create a texture that is usable only for this frame */
  createTexture(width: number, height: number): GPUTexture
}

/** Effect that draws with WebGPU. An effect without `render` only provides parameters. */
export abstract class GPUEffectBase<Params = any> {
  public static provideParameters(): TypeDescriptor {
    return new TypeDescriptor()
  }

  /**
   * Frames on the clip whose pictures are needed.
   * Workers draw frames in any order, so effects can't keep pictures of the past by themselves.
   */
  public requiredFrames?(input: RequiredFramesInput<Params>): number[]

  public initialize?(host: GPUEffectHost): void

  public render?(context: GPUEffectContext<Params>): void
}

/**
 * Where an effect runs. Effects without the declaration run on the main thread, in order of frames.
 * An `external` effect only provides parameters, and what embeds the engine applies it.
 */
export type EffectRuntime = 'main' | 'worker' | 'webgpu' | 'external'

export interface EffectClass {
  new (): PostEffectBase | GPUEffectBase
  provideParameters(): { properties: AnyParameterTypeDescriptor[] }
}
