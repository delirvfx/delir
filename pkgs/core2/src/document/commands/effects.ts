import type { DelirDocument } from '../DelirDocument'
import { createId } from '../id'
import type { ClipId, EffectId, ParamValue } from '../schema'
import { getEntity, type Position, resolveOrder } from './helpers'
import { createKeyframe, removeKeyframesOf } from './keyframes'

export const createEffectCommands = (document: DelirDocument) => ({
  add: (
    clipId: ClipId,
    props: { processor: string; referenceName?: string | null; params?: Record<string, ParamValue> },
  ): EffectId =>
    document.transact(() => {
      const { processor, referenceName = null, params = {} } = props
      getEntity(document, 'clips', clipId)
      const id = createId()
      const order = resolveOrder(document, 'effects', clipId, 'last')
      document.put('effects', { id, clipId, order, processor, referenceName, expressions: {} })
      for (const [paramName, value] of Object.entries(params)) {
        document.put('keyframes', createKeyframe({ ownerId: id, paramName, frameOnClip: 0, value }))
      }
      return id
    }),

  update: (id: EffectId, patch: { referenceName: string | null }) =>
    document.transact(() => document.put('effects', { ...getEntity(document, 'effects', id), ...patch })),

  move: (id: EffectId, position: Position) =>
    document.transact(() => {
      const effect = getEntity(document, 'effects', id)
      document.put('effects', { ...effect, order: resolveOrder(document, 'effects', effect.clipId, position, id) })
    }),

  remove: (id: EffectId) => document.transact(() => removeEffect(document, id)),
})

export const removeEffect = (document: DelirDocument, id: EffectId) => {
  getEntity(document, 'effects', id)
  removeKeyframesOf(document, id)
  document.delete('effects', id)
}
