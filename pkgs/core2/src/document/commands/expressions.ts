import type { DelirDocument } from '../DelirDocument'
import type { Clip, Effect, Script } from '../schema'
import { getEntity } from './helpers'

export const createExpressionCommands = (document: DelirDocument) => ({
  /** Set the expression of a parameter of a clip or an effect. `null` removes it. */
  set: (table: 'clips' | 'effects', ownerId: string, paramName: string, script: Omit<Script, 'type'> | null) =>
    document.transact(() => {
      const owner = getEntity(document, table, ownerId)
      const { [paramName]: _, ...expressions } = owner.expressions
      if (script) expressions[paramName] = { type: 'expression', ...script }
      document.put(table, { ...owner, expressions } as Clip & Effect)
    }),
})
