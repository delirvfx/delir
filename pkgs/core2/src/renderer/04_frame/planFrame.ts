import type { EvaluatedClip, FrameScene } from '../../evaluator/FrameScene'

export type FrameStep =
  /** Draw the clip into the picture of the frame */
  | { type: 'draw'; clip: EvaluatedClip }
  /** Draw the clip into its own texture, apply the effects, and put it on the frame */
  | { type: 'drawWithEffects'; clip: EvaluatedClip }
  /** Apply the effects to the picture drawn so far, and put it on the frame */
  | { type: 'adjust'; clip: EvaluatedClip }

/** Decide how to draw a frame, without touching the GPU */
export const planFrame = ({ clips }: Pick<FrameScene, 'clips'>): FrameStep[] =>
  clips.flatMap((clip): FrameStep[] => {
    if (clip.renderer === 'audio') return []
    if (clip.renderer === 'adjustment') return clip.effects.length > 0 ? [{ type: 'adjust', clip }] : []
    return [{ type: clip.effects.length > 0 ? 'drawWithEffects' : 'draw', clip }]
  })
