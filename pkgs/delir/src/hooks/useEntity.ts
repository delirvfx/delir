import type { PublicEntity, TableName } from '@delirvfx/core2/document'
import { useCallback, useSyncExternalStore } from 'react'
import { delir } from '@/domain/delir'

const NO_SUBSCRIPTION = () => () => {}

/** Subscribe to an entity. Null when it doesn't exist. */
export const useEntity = <T extends TableName>(table: T, id: string | null): PublicEntity<T> | null => {
  const subscribe = useCallback(
    (listener: () => void) => (id === null ? NO_SUBSCRIPTION() : delir.entities.subscribe(table, id, listener)),
    [table, id],
  )
  return useSyncExternalStore(subscribe, () => (id === null ? null : delir.entities.get(table, id)))
}
