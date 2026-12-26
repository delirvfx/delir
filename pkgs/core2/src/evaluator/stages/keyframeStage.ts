import type { AnyParameterTypeDescriptor } from '../../params/TypeDescriptor'
import { CLIP_TYPES } from '../../params/clipTypes'
import { type RuntimeValues, toRuntimeValue } from '../../params/values'
import type { DocumentEvaluator, EvaluationContext } from '../DocumentEvaluatorStack'
import { calcValueAt } from '../keyframe/calcValueAt'

/** Fills parameters with the values calculated from keyframes */
export const keyframeStage: DocumentEvaluator = {
  id: 'keyframe',
  priority: 0,
  evaluateScene: (scene, context) => ({
    ...scene,
    clips: scene.clips.map((clip) => {
      const evaluate = (ownerId: string, descriptors: readonly AnyParameterTypeDescriptor[]) =>
        evaluateParams(context, ownerId, descriptors, clip.frameOnClip)

      const params = evaluate(clip.clipId, CLIP_TYPES[clip.renderer].parameters.properties)
      const effectParams: Record<string, RuntimeValues> = {}
      const effects = context.document.getChildIds('effects', clip.clipId).map((effectId) => {
        const { processor, referenceName } = context.document.get('effects', effectId)!
        const params = evaluate(effectId, context.getEffectParameters(processor) ?? [])
        if (referenceName !== null) effectParams[referenceName] = params
        return { effectId, processor, params }
      })

      return {
        ...clip,
        params,
        effects,
        expressionSource: { ...clip.expressionSource, clipParams: params, effectParams },
      }
    }),
  }),
}

const evaluateParams = (
  { document, resolveAsset }: EvaluationContext,
  ownerId: string,
  descriptors: readonly AnyParameterTypeDescriptor[],
  frameOnClip: number,
): RuntimeValues =>
  Object.fromEntries(
    descriptors.map((descriptor) => [
      descriptor.paramName,
      toRuntimeValue(
        calcValueAt(descriptor, document.getTrack(ownerId, descriptor.paramName), frameOnClip),
        resolveAsset,
      ),
    ]),
  )
