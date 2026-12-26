import { createExpressionContext } from '../../evaluator/expression/createExpressionContext'
import type { EvaluatedClip, EvaluatedEffect } from '../../evaluator/FrameScene'
import type { EffectInfo } from '../../plugin/effects'

export const createEffectInfo = (clip: EvaluatedClip, { effectId, params }: EvaluatedEffect): EffectInfo => {
  const { composition, frame } = clip.expressionSource
  const { width, height, framerate, durationFrames } = composition
  return {
    effect: { id: effectId },
    width,
    height,
    framerate,
    durationFrames,
    frame,
    time: frame / framerate,
    frameOnClip: clip.frameOnClip,
    timeOnClip: clip.frameOnClip / framerate,
    parameters: params,
    expressionContext: createExpressionContext(clip.expressionSource),
  }
}
