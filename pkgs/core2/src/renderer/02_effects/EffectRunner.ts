import type { EffectId } from '../../document/schema'
import type { EvaluatedClip, EvaluatedEffect } from '../../evaluator/FrameScene'
import { EffectPluginMissingException } from '../../exceptions'
import { toParamValue } from '../../params/values'
import type { GPUEffectBase } from '../../plugin/effects'
import { GPUEffectHost } from '../../plugin/GPUEffectHost'
import type { PluginRegistry } from '../../plugin/PluginRegistry'
import type { Compositor } from '../00_gpu/Compositor'
import type { FrameRecorder } from '../00_gpu/FrameRecorder'
import type { Gpu } from '../00_gpu/Gpu'
import type { HostBridge } from '../HostBridge'
import { CanvasBridge } from './CanvasBridge'
import { CanvasEffects } from './CanvasEffects'
import { createEffectInfo } from './createEffectInfo'
import { PixelReader } from './PixelReader'

export interface EffectOptions {
  /** Skip effects whose plugin is missing, instead of failing */
  ignoreMissingEffect: boolean
  /** Skip external effects that failed, and record them in `failures`, instead of failing */
  skipFailedExternalEffect: boolean
}

/** Pictures at other frames that the effects of a clip require, by the index of the effect */
export type RequiredPictures = ReadonlyMap<number, ReadonlyMap<number, GPUTexture>>

/** Applies the effects of clips */
export class EffectRunner {
  /** Reasons why effects were skipped */
  public readonly failures = new Map<EffectId, string>()
  private readonly instances = new Map<string, GPUEffectBase>()
  private readonly effectHost: GPUEffectHost
  private readonly bridge: CanvasBridge
  private readonly canvasEffects: CanvasEffects
  private readonly pixels: PixelReader

  constructor(
    private readonly gpu: Gpu,
    compositor: Compositor,
    private readonly plugins: PluginRegistry,
    private readonly host: HostBridge,
  ) {
    this.effectHost = new GPUEffectHost(gpu.device, gpu.format)
    this.bridge = new CanvasBridge(gpu, compositor)
    this.canvasEffects = new CanvasEffects(plugins)
    this.pixels = new PixelReader(gpu)
  }

  /** Whether the effects can be applied without waiting */
  public isSynchronous(effects: readonly EvaluatedEffect[]): boolean {
    return effects.every(({ processor }) => (this.plugins.get(processor)?.runtime ?? 'webgpu') === 'webgpu')
  }

  /** Frames on the clip that an effect requires, except for the current one */
  public getRequiredFrames(clip: EvaluatedClip, index: number): number[] {
    const { effectId, processor, params } = clip.effects[index]
    if (this.plugins.get(processor)?.runtime !== 'webgpu') return []
    const effect = this.getInstance(effectId, processor)
    const { framerate } = clip.expressionSource.composition
    const frames = effect.requiredFrames?.({ frameOnClip: clip.frameOnClip, framerate, parameters: params }) ?? []
    return frames.filter((frame) => frame !== clip.frameOnClip)
  }

  /**
   * Apply effects in order and return the resulting texture, which the caller has to release.
   * `source` is only read. It is returned as is when nothing is drawn.
   */
  public async apply(
    source: GPUTexture,
    clip: EvaluatedClip,
    effects: readonly EvaluatedEffect[],
    recorder: FrameRecorder,
    requiredPictures: RequiredPictures,
    { ignoreMissingEffect, skipFailedExternalEffect }: EffectOptions,
  ): Promise<GPUTexture> {
    let current = source
    for (const [index, effect] of effects.entries()) {
      const plugin = this.plugins.get(effect.processor)
      if (!plugin) {
        if (ignoreMissingEffect) continue
        throw new EffectPluginMissingException(`Missing effect plugin ${effect.processor}`)
      }

      let next: GPUTexture | null
      if (plugin.runtime === 'webgpu') {
        next = this.applyOnGpu(current, clip, effect, recorder, requiredPictures.get(index) ?? new Map())
      } else {
        recorder.submit()
        if (plugin.runtime === 'worker') next = await this.applyOnCanvas(current, clip, effect)
        else if (plugin.runtime === 'external') {
          next = await this.applyExternally(current, clip, effect).catch((e) => {
            if (!skipFailedExternalEffect) throw e
            this.failures.set(effect.effectId, e.message)
            return null
          })
        } else next = await this.applyOnHost(current, clip, effect)
      }
      if (!next) continue
      if (current !== source) this.gpu.textures.release(current)
      current = next
    }
    return current
  }

  /** Recreate effects, because their plugins were replaced */
  public clear() {
    this.instances.clear()
    this.canvasEffects.clear()
  }

  private applyOnGpu(
    source: GPUTexture,
    clip: EvaluatedClip,
    evaluated: EvaluatedEffect,
    recorder: FrameRecorder,
    pictures: ReadonlyMap<number, GPUTexture>,
  ): GPUTexture | null {
    const effect = this.getInstance(evaluated.effectId, evaluated.processor)
    if (!effect.render) return null

    const { device, textures, buffers } = this.gpu
    const target = textures.acquire(source.width, source.height)
    effect.render({
      ...createEffectInfo(clip, evaluated),
      device,
      encoder: recorder.encoder,
      source,
      target,
      frames: new Map(pictures).set(clip.frameOnClip, source),
      createUniform: (data) => buffers.writeUniform(data),
      createStorage: (data) => buffers.writeStorage(data),
      createTexture: (width, height) => {
        const texture = textures.acquire(width, height)
        recorder.closeOnFinish({ close: () => textures.release(texture) })
        return texture
      },
    })
    return target
  }

  private async applyOnCanvas(source: GPUTexture, clip: EvaluatedClip, effect: EvaluatedEffect): Promise<GPUTexture> {
    const canvas = this.bridge.toCanvas(source)
    await this.canvasEffects.apply(canvas, clip, effect)
    const target = this.gpu.textures.acquire(source.width, source.height)
    this.gpu.upload(canvas, target)
    return target
  }

  private async applyOnHost(
    source: GPUTexture,
    clip: EvaluatedClip,
    { effectId }: EvaluatedEffect,
  ): Promise<GPUTexture> {
    const { composition, frame } = clip.expressionSource
    const image = await this.host.applyEffect(
      { compositionId: composition.id, clipId: clip.clipId, effectId, frame },
      this.bridge.toImageBitmap(source),
    )
    const target = this.gpu.textures.acquire(source.width, source.height)
    this.gpu.upload(image, target)
    image.close()
    return target
  }

  private async applyExternally(
    source: GPUTexture,
    clip: EvaluatedClip,
    { effectId, processor, params }: EvaluatedEffect,
  ): Promise<GPUTexture> {
    const { width, height } = source
    const { framerate, durationFrames } = clip.expressionSource.composition
    let applying!: Promise<VideoFrame>
    await this.pixels.read(source, (pixels) => {
      applying = this.host.applyExternalEffect({
        processor,
        effectId,
        params: Object.fromEntries(Object.entries(params).map(([name, value]) => [name, toParamValue(value)])),
        time: clip.frameOnClip / framerate,
        duration: durationFrames / framerate,
        framerate,
        width,
        height,
        channelOrder: this.gpu.format === 'bgra8unorm' ? 'bgra' : 'rgba',
        pixels,
      })
    })
    const image = await applying
    const target = this.gpu.textures.acquire(width, height)
    this.gpu.upload(image, target)
    image.close()
    return target
  }

  private getInstance(effectId: string, processor: string): GPUEffectBase {
    const existing = this.instances.get(effectId)
    if (existing) return existing

    const effect = new (this.plugins.get(processor)!.class)() as GPUEffectBase
    effect.initialize?.(this.effectHost)
    this.instances.set(effectId, effect)
    return effect
  }
}
