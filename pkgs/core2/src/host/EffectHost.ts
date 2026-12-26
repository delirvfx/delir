import type { DocumentEvaluatorStack } from '../evaluator/DocumentEvaluatorStack'
import { RenderingFailedException } from '../exceptions'
import type { PluginRegistry } from '../plugin/PluginRegistry'
import { CanvasEffects } from '../renderer/02_effects/CanvasEffects'
import type { RenderTarget } from '../worker/messages'

/** Applies effects whose plugins don't declare that they work in workers */
export class EffectHost {
  private readonly effects: CanvasEffects
  private lastApply: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly evaluators: DocumentEvaluatorStack,
    plugins: PluginRegistry,
  ) {
    this.effects = new CanvasEffects(plugins)
  }

  public apply(target: RenderTarget & { clipId: string; effectId: string }, image: ImageBitmap): Promise<ImageBitmap> {
    // Effects can keep their state between frames, so apply them one by one
    const applying = this.lastApply.then(async () => {
      const { compositionId, frame, clipId, effectId } = target
      const clip = this.evaluators.evaluate(compositionId, frame, null, ({ id }) => id === clipId)?.clips.at(0)
      const effect = clip?.effects.find((effect) => effect.effectId === effectId)
      if (!clip || !effect) throw new RenderingFailedException('The effect is not found')

      const canvas = new OffscreenCanvas(image.width, image.height)
      canvas.getContext('2d')!.drawImage(image, 0, 0)
      image.close()
      await this.effects.apply(canvas, clip, effect)
      return canvas.transferToImageBitmap()
    })
    this.lastApply = applying.catch(() => {})
    return applying
  }

  public clear() {
    this.effects.clear()
  }
}
