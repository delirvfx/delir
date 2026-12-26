import type { EntityChange } from '../../document/DelirDocument'
import type { Effect, Keyframe } from '../../document/schema'
import type { DocumentEvaluatorStack } from '../../evaluator/DocumentEvaluatorStack'
import { createExpressionContext } from '../../evaluator/expression/createExpressionContext'
import { RenderingFailedException, UserCodeException } from '../../exceptions'
import type { AssetResolver } from '../../params/values'
import type { Expression } from '../../values'
import type { RenderTarget } from '../../worker/messages'
import { P5Sketch } from './P5Sketch'

type SketchTarget = RenderTarget & { clipId: string; audioBuffer: Float32Array[] | null }

interface RunningSketch {
  sketch: P5Sketch
  code: string
  lastFrame: number
}

/**
 * Draws sketches of clips.
 * A sketch keeps its state in variables, so a frame is always drawn after all frames before it.
 */
export class SketchHost {
  private readonly running = new Map<string, RunningSketch>()
  private lastDraw: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly evaluators: DocumentEvaluatorStack,
    private readonly resolveAsset: AssetResolver,
  ) {}

  public draw(target: SketchTarget): Promise<ImageBitmap> {
    const drawing = this.lastDraw.then(() => this.drawInOrder(target))
    this.lastDraw = drawing.catch(() => {})
    return drawing
  }

  /** Restart the sketches that the changes affect */
  public invalidate(changes: readonly EntityChange[]) {
    for (const { table, id, before, after } of changes) {
      const entity = after ?? before
      if (table === 'clips') this.stop(id)
      else if (table === 'effects') this.stop((entity as Effect).clipId)
      else if (table === 'keyframes') {
        const { ownerId } = entity as Keyframe
        this.stop(ownerId)
        const effect = this.evaluators.getDocument().get('effects', ownerId)
        if (effect) this.stop(effect.clipId)
      }
    }
  }

  public destroy() {
    for (const clipId of [...this.running.keys()]) this.stop(clipId)
  }

  private async drawInOrder({ compositionId, frame, clipId, audioBuffer }: SketchTarget): Promise<ImageBitmap> {
    const evaluate = (frame: number) => {
      const scene = this.evaluators.evaluate(compositionId, frame, audioBuffer, ({ id }) => id === clipId)
      const clip = scene?.clips.at(0)
      if (!clip) throw new RenderingFailedException('The clip is not found')
      return clip
    }
    const { frameOnClip, params } = evaluate(frame)
    const { code } = params.sketch as Expression
    const beginFrame = frame - frameOnClip

    try {
      let running = this.running.get(clipId)
      if (!running || running.code !== code || running.lastFrame > frameOnClip) {
        this.stop(clipId)
        running = { sketch: new P5Sketch(this.resolveAsset), code, lastFrame: -1 }
        this.running.set(clipId, running)
        const { expressionSource } = evaluate(beginFrame)
        await running.sketch.setup(code, expressionSource.composition, createExpressionContext(expressionSource))
      }
      while (running.lastFrame < frameOnClip) {
        const next = running.lastFrame + 1
        await running.sketch.draw(next, createExpressionContext(evaluate(beginFrame + next).expressionSource))
        running.lastFrame = next
      }
      return await createImageBitmap(running.sketch.getCanvas())
    } catch (e) {
      this.stop(clipId)
      if (e instanceof UserCodeException) throw e
      throw new UserCodeException(`P5.js script error (${e.message})`, {
        sourceError: e,
        location: { type: 'clip', entityId: clipId, paramName: 'sketch' },
      })
    }
  }

  private stop(clipId: string) {
    this.running.get(clipId)?.sketch.destroy()
    this.running.delete(clipId)
  }
}
