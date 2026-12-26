import type { DelirDocument } from '../DelirDocument'
import { createId } from '../id'
import type { CompositionId, LayerId } from '../schema'
import { removeClip } from './clips'
import { getEntity, type Position, resolveOrder } from './helpers'

export const createLayerCommands = (document: DelirDocument) => ({
  add: (props: { compositionId: CompositionId; name?: string; at?: Position }): LayerId =>
    document.transact(() => {
      const { compositionId, name = '', at = 'first' } = props
      getEntity(document, 'compositions', compositionId)
      const id = createId()
      document.put('layers', { id, compositionId, name, order: resolveOrder(document, 'layers', compositionId, at) })
      return id
    }),

  update: (id: LayerId, patch: { name: string }) =>
    document.transact(() => document.put('layers', { ...getEntity(document, 'layers', id), ...patch })),

  move: (id: LayerId, position: Position) =>
    document.transact(() => {
      const layer = getEntity(document, 'layers', id)
      document.put('layers', { ...layer, order: resolveOrder(document, 'layers', layer.compositionId, position, id) })
    }),

  remove: (id: LayerId) => document.transact(() => removeLayer(document, id)),
})

export const removeLayer = (document: DelirDocument, id: LayerId) => {
  getEntity(document, 'layers', id)
  for (const clipId of document.getChildIds('clips', id)) removeClip(document, clipId)
  document.delete('layers', id)
}
