import type { DelirDocument } from '../DelirDocument'
import { createId } from '../id'
import type { Composition, CompositionId } from '../schema'
import { getEntity, resolveOrder } from './helpers'
import { removeLayer } from './layers'

type CompositionProps = Omit<Composition, 'id' | 'order'>

export const createCompositionCommands = (document: DelirDocument) => ({
  add: (props: CompositionProps): CompositionId =>
    document.transact(() => {
      const id = createId()
      document.put('compositions', { ...props, id, order: resolveOrder(document, 'compositions', '', 'last') })
      return id
    }),

  update: (id: CompositionId, patch: Partial<CompositionProps>) =>
    document.transact(() => document.put('compositions', { ...getEntity(document, 'compositions', id), ...patch })),

  remove: (id: CompositionId) =>
    document.transact(() => {
      getEntity(document, 'compositions', id)
      for (const layerId of document.getChildIds('layers', id)) removeLayer(document, layerId)
      document.delete('compositions', id)
    }),
})
