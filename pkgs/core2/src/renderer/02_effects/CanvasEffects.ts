import type { EvaluatedClip, EvaluatedEffect } from '../../evaluator/FrameScene'
import { EffectPluginMissingException } from '../../exceptions'
import { toParamValue } from '../../params/values'
import type { PostEffectBase } from '../../plugin/effects'
import type { PluginRegistry } from '../../plugin/PluginRegistry'
import { createEffectInfo } from './createEffectInfo'
import WebGLContext from './WebGLContext'

/** Applies effects that draw with Canvas 2D or WebGL. This works on both the main thread and workers. */
export class CanvasEffects {
  private readonly instances = new Map<string, { effect: PostEffectBase; initialKey: string | null }>()
  private gl: WebGLContext | null = null

  constructor(private readonly plugins: PluginRegistry) {}

  /** Replace the picture of the canvas with the result of the effect */
  public async apply(canvas: OffscreenCanvas, clip: EvaluatedClip, evaluated: EvaluatedEffect) {
    const { effectId, processor, params } = evaluated
    const plugin = this.plugins.get(processor)
    if (!plugin) throw new EffectPluginMissingException(`Missing effect plugin ${processor}`)

    const { width, height } = canvas
    this.gl ??= new WebGLContext(width, height)
    this.gl.setSize(width, height)
    const context = { ...createEffectInfo(clip, evaluated), gl: this.gl }

    let instance = this.instances.get(effectId)
    if (!instance) {
      instance = { effect: new plugin.class() as PostEffectBase, initialKey: null }
      this.instances.set(effectId, instance)
    }
    // Effects can prepare from parameters that are constant during a clip, such as code of shaders
    const constants = plugin.parameters.filter(({ animatable }) => !animatable)
    const initialKey = JSON.stringify([
      width,
      height,
      ...constants.map(({ paramName }) => toParamValue(params[paramName])),
    ])
    if (instance.initialKey !== initialKey) {
      await instance.effect.initialize(context)
      instance.initialKey = initialKey
    }

    await instance.effect.render({ ...context, srcCanvas: canvas, destCanvas: canvas })
    const canvasContext = canvas.getContext('2d')!
    canvasContext.globalAlpha = 1
    canvasContext.resetTransform()
  }

  /** Recreate effects, because their plugins were replaced */
  public clear() {
    this.instances.clear()
  }
}
