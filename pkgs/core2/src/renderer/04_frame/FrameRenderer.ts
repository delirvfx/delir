import type { ClipId, EffectId } from '../../document/schema'
import type { EvaluatedClip, FrameScene } from '../../evaluator/FrameScene'
import { IDENTITY, type Size } from '../../geometry/matrix'
import type { PluginRegistry } from '../../plugin/PluginRegistry'
import { Compositor } from '../00_gpu/Compositor'
import { FrameRecorder } from '../00_gpu/FrameRecorder'
import { Gpu } from '../00_gpu/Gpu'
import { type EffectOptions, EffectRunner, type RequiredPictures } from '../02_effects/EffectRunner'
import { ClipContents, type ClipPicture } from '../03_clips/ClipContents'
import type { HostBridge } from '../HostBridge'
import { type FrameStep, planFrame } from './planFrame'

export interface RenderOptions extends EffectOptions {
  /** Leave the background transparent instead of filling it with the color of the composition */
  isTransparent: boolean
}

export interface RenderedFrame {
  image: VideoFrame
  /** Sizes of what the clips show, which are known only by loading them */
  contentSizes: Map<ClipId, Size>
  /** Reasons why effects were skipped */
  effectErrors: Map<EffectId, string>
}

/** Evaluates another frame of the same composition */
type EvaluateFrame = (frame: number) => FrameScene | null

/** Pictures at the frames that effects require are kept, because the following frames usually need them again */
const MAX_REQUIRED_PICTURES = 8

/** Draws frames of a composition */
export class FrameRenderer {
  private readonly canvas = new OffscreenCanvas(1, 1)
  private readonly context: GPUCanvasContext
  private readonly compositor: Compositor
  private readonly contents: ClipContents
  private readonly effects: EffectRunner
  private readonly requiredPictures = new Map<string, GPUTexture>()
  private canvasState = ''

  public static async create(plugins: PluginRegistry, host: HostBridge): Promise<FrameRenderer> {
    return new FrameRenderer(await Gpu.create(), plugins, host)
  }

  private constructor(
    private readonly gpu: Gpu,
    plugins: PluginRegistry,
    host: HostBridge,
  ) {
    this.context = this.canvas.getContext('webgpu')!
    this.compositor = new Compositor(gpu)
    this.contents = new ClipContents(gpu, host)
    this.effects = new EffectRunner(gpu, this.compositor, plugins, host)
  }

  /** Draw a frame. Only one frame can be drawn at a time. */
  public async render(scene: FrameScene, evaluate: EvaluateFrame, options: RenderOptions): Promise<RenderedFrame> {
    this.gpu.buffers.rewind()
    this.gpu.textures.beginFrame()
    this.contents.beginFrame()
    this.effects.failures.clear()

    const { composition } = scene
    const steps = planFrame(scene)
    const recorder = new FrameRecorder(this.gpu)
    try {
      const pictures = await this.loadPictures(steps, recorder, 'current')
      const required = new Map<FrameStep, RequiredPictures>()
      for (const step of steps) {
        if (step.type !== 'draw') required.set(step, await this.loadRequiredPictures(step.clip, evaluate, options))
      }

      this.configureCanvas(composition, options.isTransparent)
      const isSynchronous = steps.every(({ clip }) => this.effects.isSynchronous(clip.effects))
      // The texture of a canvas expires while waiting, so draw into it only when nothing is waited for
      const target = isSynchronous
        ? this.context.getCurrentTexture()
        : this.gpu.textures.acquire(composition.width, composition.height)
      const { r, g, b } = composition.backgroundColor
      recorder.clear(target, options.isTransparent ? [0, 0, 0, 0] : [r / 255, g / 255, b / 255, 1])
      await this.drawSteps(steps, pictures, required, target, recorder, options)

      if (!isSynchronous) {
        this.drawTexture(target, this.context.getCurrentTexture(), recorder)
        this.gpu.textures.release(target)
      }
      recorder.finish()
      // The effects can succeed on the next frame
      if (this.effects.failures.size > 0) this.clearRequiredPictures()

      return {
        image: new VideoFrame(this.canvas, {
          timestamp: Math.round((scene.frame / composition.framerate) * 1_000_000),
          alpha: options.isTransparent ? 'keep' : 'discard',
        }),
        contentSizes: new Map([...pictures].map(([{ clip }, { contentSize }]) => [clip.clipId, contentSize])),
        effectErrors: new Map(this.effects.failures),
      }
    } catch (e) {
      // Effects of users can fail at any point, and must not break the following frames
      recorder.discard()
      this.gpu.textures.recover()
      throw e
    }
  }

  /** Forget pictures made from the document, because it was changed */
  public clearRequiredPictures() {
    for (const texture of this.requiredPictures.values()) texture.destroy()
    this.requiredPictures.clear()
  }

  /** Forget everything made from plugins and files */
  public clear() {
    this.clearRequiredPictures()
    this.effects.clear()
    this.contents.clear()
  }

  public destroy() {
    this.clear()
    this.gpu.destroy()
  }

  private async loadPictures(steps: readonly FrameStep[], recorder: FrameRecorder, purpose: 'current' | 'required') {
    const pictures = new Map<FrameStep, ClipPicture>()
    for (const step of steps) {
      if (step.type === 'adjust') continue
      const picture = await this.contents.load(step.clip, recorder, purpose)
      if (picture) pictures.set(step, picture)
    }
    return pictures
  }

  private async drawSteps(
    steps: readonly FrameStep[],
    pictures: ReadonlyMap<FrameStep, ClipPicture>,
    required: ReadonlyMap<FrameStep, RequiredPictures>,
    target: GPUTexture,
    recorder: FrameRecorder,
    options: RenderOptions,
  ) {
    for (const step of steps) {
      const { clip } = step
      if (step.type === 'adjust') {
        const adjusted = await this.effects.apply(target, clip, clip.effects, recorder, required.get(step)!, options)
        if (adjusted === target) continue
        this.drawTexture(adjusted, target, recorder, Math.max(0, Math.min(clip.params.opacity as number, 100)) / 100)
        this.gpu.textures.release(adjusted)
        continue
      }

      const picture = pictures.get(step)
      if (!picture) continue
      if (step.type === 'draw') {
        this.compositor.draw(recorder.getPass(target), target, picture.content, picture.placement)
        continue
      }

      const source = this.drawAlone(picture, target, recorder)
      const result = await this.effects.apply(source, clip, clip.effects, recorder, required.get(step)!, options)
      this.drawTexture(result, target, recorder)
      if (result !== source) this.gpu.textures.release(result)
      this.gpu.textures.release(source)
    }
  }

  private drawAlone({ content, placement }: ClipPicture, { width, height }: Size, recorder: FrameRecorder) {
    const texture = this.gpu.textures.acquire(width, height)
    recorder.clear(texture)
    this.compositor.draw(recorder.getPass(texture), texture, content, placement)
    return texture
  }

  private drawTexture(texture: GPUTexture, target: GPUTexture, recorder: FrameRecorder, opacity = 1) {
    this.compositor.draw(
      recorder.getPass(target),
      target,
      { type: 'texture', texture },
      { size: target, matrix: IDENTITY, opacity },
    )
  }

  private async loadRequiredPictures(
    clip: EvaluatedClip,
    evaluate: EvaluateFrame,
    options: RenderOptions,
  ): Promise<RequiredPictures> {
    const pictures = new Map<number, Map<number, GPUTexture>>()
    for (const index of clip.effects.keys()) {
      const frames = new Map<number, GPUTexture>()
      for (const frame of this.effects.getRequiredFrames(clip, index)) {
        frames.set(frame, await this.getPictureAt(clip, index, frame, evaluate, options))
      }
      if (frames.size > 0) pictures.set(index, frames)
    }
    return pictures
  }

  /** Get what the effect at the index would receive at another frame on the clip */
  private async getPictureAt(
    clip: EvaluatedClip,
    effectIndex: number,
    frameOnClip: number,
    evaluate: EvaluateFrame,
    options: RenderOptions,
  ): Promise<GPUTexture> {
    const key = `${clip.clipId}/${effectIndex}/${frameOnClip}`
    const existing = this.requiredPictures.get(key)
    if (existing) return existing

    const { composition, frame } = clip.expressionSource
    const scene = evaluate(frame - clip.frameOnClip + frameOnClip)
    const clipIndex = scene?.clips.findIndex(({ clipId }) => clipId === clip.clipId) ?? -1
    const recorder = new FrameRecorder(this.gpu)
    const target = this.gpu.textures.acquire(composition.width, composition.height)
    recorder.clear(target)

    let result = target
    if (scene && clipIndex !== -1) {
      const found = scene.clips[clipIndex]
      const effects = found.effects.slice(0, effectIndex)
      const isAdjustment = found.renderer === 'adjustment'
      const steps = planFrame({ clips: isAdjustment ? scene.clips.slice(0, clipIndex) : [{ ...found, effects }] })

      const required = new Map<FrameStep, RequiredPictures>()
      for (const step of steps) {
        if (step.type !== 'draw') required.set(step, await this.loadRequiredPictures(step.clip, evaluate, options))
      }
      const pictures = await this.loadPictures(steps, recorder, 'required')
      if (isAdjustment) {
        const { r, g, b } = scene.composition.backgroundColor
        recorder.clear(target, options.isTransparent ? [0, 0, 0, 0] : [r / 255, g / 255, b / 255, 1])
      }
      await this.drawSteps(steps, pictures, required, target, recorder, options)

      if (isAdjustment && effects.length > 0) {
        const requiredByEffects = await this.loadRequiredPictures({ ...found, effects }, evaluate, options)
        result = await this.effects.apply(target, found, effects, recorder, requiredByEffects, options)
      }
    }
    recorder.finish()

    if (result !== target) this.gpu.textures.release(target)
    this.gpu.textures.detach(result)
    if (this.requiredPictures.size >= MAX_REQUIRED_PICTURES) {
      const [[oldestKey, oldest]] = this.requiredPictures
      oldest.destroy()
      this.requiredPictures.delete(oldestKey)
    }
    this.requiredPictures.set(key, result)
    return result
  }

  private configureCanvas({ width, height }: Size, isTransparent: boolean) {
    const state = `${width}x${height}/${isTransparent}`
    if (state === this.canvasState) return
    this.canvasState = state
    this.canvas.width = width
    this.canvas.height = height
    this.context.configure({
      device: this.gpu.device,
      format: this.gpu.format,
      // Adjustment clips read the picture drawn so far
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      alphaMode: isTransparent ? 'premultiplied' : 'opaque',
    })
  }
}
