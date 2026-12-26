import type { DelirDocument } from '../DelirDocument'
import { createId } from '../id'
import type { Asset, AssetId } from '../schema'
import { getEntity, resolveOrder } from './helpers'

type AssetProps = Pick<Asset, 'name' | 'fileType' | 'path'>

export const createAssetCommands = (document: DelirDocument) => ({
  add: (props: AssetProps): AssetId =>
    document.transact(() => {
      const id = createId()
      document.put('assets', { ...props, id, order: resolveOrder(document, 'assets', '', 'last') })
      return id
    }),

  update: (id: AssetId, patch: Partial<AssetProps>) =>
    document.transact(() => document.put('assets', { ...getEntity(document, 'assets', id), ...patch })),

  /** Remove an asset. Parameters that refer to it are kept, and resolved as no asset. */
  remove: (id: AssetId) =>
    document.transact(() => {
      getEntity(document, 'assets', id)
      document.delete('assets', id)
    }),
})
