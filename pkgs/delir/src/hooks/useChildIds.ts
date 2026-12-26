import type { TableName } from '@delirvfx/core2/document'
import { useCallback, useSyncExternalStore } from 'react'
import { delir } from '@/domain/delir'

const NO_IDS: readonly string[] = Object.freeze([])

/** Subscribe to the list of children. It changes only when a child is added, removed or reordered. */
export const useChildIds = (table: TableName, parentId: string | null = ''): readonly string[] => {
  const subscribe = useCallback(
    (listener: () => void) =>
      parentId === null ? () => {} : delir.entities.subscribeChildIds(table, parentId, listener),
    [table, parentId],
  )
  return useSyncExternalStore(subscribe, () =>
    parentId === null ? NO_IDS : delir.entities.getChildIds(table, parentId),
  )
}
