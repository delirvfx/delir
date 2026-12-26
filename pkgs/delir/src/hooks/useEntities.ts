import type { PublicEntity, TableName } from '@delirvfx/core2/document'
import { useCallback, useRef, useSyncExternalStore } from 'react'
import { delir } from '@/domain/delir'

/** Subscribe to several entities. The ones that don't exist are left out. */
export const useEntities = <T extends TableName>(table: T, ids: readonly string[]): readonly PublicEntity<T>[] => {
  const previousRef = useRef<readonly PublicEntity<T>[]>([])

  const subscribe = useCallback(
    (listener: () => void) => {
      const unsubscribes = ids.map((id) => delir.entities.subscribe(table, id, listener))
      return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
    },
    [table, ids],
  )
  return useSyncExternalStore(subscribe, () => {
    const entities = ids.flatMap((id) => delir.entities.get(table, id) ?? [])
    const previous = previousRef.current
    const isSame = entities.length === previous.length && entities.every((entity, i) => entity === previous[i])
    if (!isSame) previousRef.current = entities
    return previousRef.current
  })
}
