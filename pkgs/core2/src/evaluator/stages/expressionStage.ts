import type { Script } from '../../document/schema'
import { UserCodeException, type UserCodeLocation } from '../../exceptions'
import type { RuntimeValue, RuntimeValues } from '../../params/values'
import { ColorRGB, ColorRGBA } from '../../values'
import type { DocumentEvaluator } from '../DocumentEvaluatorStack'
import { compileTypeScript } from '../expression/compileTypeScript'
import { createExpressionContext, type ExpressionSource } from '../expression/createExpressionContext'
import { runInSandbox } from '../expression/runInSandbox'

/** Applies expressions to the values calculated from keyframes */
export const expressionStage: DocumentEvaluator = {
  id: 'expression',
  priority: 100,
  evaluateScene: (scene, { document }) => ({
    ...scene,
    clips: scene.clips.map((clip) => {
      const apply = (type: UserCodeLocation['type'], entityId: string, params: RuntimeValues) => {
        const owner = type === 'clip' ? document.get('clips', entityId) : document.get('effects', entityId)
        return applyExpressions(owner?.expressions ?? {}, params, clip.expressionSource, { type, entityId })
      }
      return {
        ...clip,
        params: apply('clip', clip.clipId, clip.params),
        effects: clip.effects.map((effect) => ({ ...effect, params: apply('effect', effect.effectId, effect.params) })),
      }
    }),
  }),
}

const applyExpressions = (
  expressions: Record<string, Script>,
  params: RuntimeValues,
  source: ExpressionSource,
  owner: Omit<UserCodeLocation, 'paramName'>,
): RuntimeValues => {
  const targets = Object.entries(expressions).filter(([paramName]) => Object.hasOwn(params, paramName))
  if (targets.length === 0) return params

  const applied = { ...params }
  for (const [paramName, { code }] of targets) {
    const currentValue = params[paramName]
    try {
      const scope = { ColorRGB, ColorRGBA, currentValue, ...createExpressionContext(source) }
      const result = runInSandbox(compile(code), scope, { filename: `${owner.entityId}.expression.ts` })
      if (result !== undefined) applied[paramName] = result as RuntimeValue
    } catch (e) {
      throw new UserCodeException(`Expression failed (${e.message})`, {
        sourceError: e,
        location: { ...owner, paramName },
      })
    }
  }
  return applied
}

const compiledCodes = new Map<string, string>()
const MAX_COMPILED_CODES = 1000

const compile = (code: string) => {
  const existing = compiledCodes.get(code)
  if (existing !== undefined) return existing

  const compiled = compileTypeScript(code)
  if (compiledCodes.size >= MAX_COMPILED_CODES) compiledCodes.clear()
  compiledCodes.set(code, compiled)
  return compiled
}
