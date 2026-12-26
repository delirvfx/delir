import type { DocumentReader } from '../document/DelirDocument'
import type { AssetResolver } from '../params/values'
import { DocumentEvaluatorStack, type EffectParameterLookup } from './DocumentEvaluatorStack'
import { expressionStage } from './stages/expressionStage'
import { keyframeStage } from './stages/keyframeStage'
import { overrideStage } from './stages/overrideStage'

/** Create the stack with the standard stages. Every thread has to use the same stages. */
export const createEvaluatorStack = (
  document: DocumentReader,
  resolveAsset: AssetResolver,
  getEffectParameters: EffectParameterLookup,
): DocumentEvaluatorStack => {
  const stack = new DocumentEvaluatorStack(document, resolveAsset, getEffectParameters)
  for (const stage of [keyframeStage, expressionStage, overrideStage]) stack.add(stage)
  return stack
}
