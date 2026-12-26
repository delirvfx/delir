import type { DelirDocument } from '../DelirDocument'
import { createOrderBetween } from '../order'
import type { EntityByTable, TableName } from '../schema'

/** Where to put an item in a list, told without its order key */
export type Position = 'first' | 'last' | { before: string } | { after: string }

type OrderedTable = 'assets' | 'compositions' | 'layers' | 'effects'

export const getEntity = <T extends TableName>(document: DelirDocument, table: T, id: string): EntityByTable[T] => {
  const entity = document.get(table, id)
  if (!entity) throw new Error(`${id} is not found in ${table}`)
  return entity
}

/** Create the order key to put an item at the position */
export const resolveOrder = (
  document: DelirDocument,
  table: OrderedTable,
  parentId: string,
  position: Position,
  movingId?: string,
): string => {
  const ids = document.getChildIds(table, parentId).filter((id) => id !== movingId)
  const orderAt = (index: number) => {
    const id = ids[index]
    return id === undefined ? null : getEntity(document, table, id).order
  }

  if (position === 'first') return createOrderBetween(null, orderAt(0))
  if (position === 'last') return createOrderBetween(orderAt(ids.length - 1), null)

  const targetId = 'before' in position ? position.before : position.after
  const targetIndex = ids.indexOf(targetId)
  if (targetIndex === -1) throw new Error(`${targetId} is not in the list`)
  const index = 'before' in position ? targetIndex : targetIndex + 1
  return createOrderBetween(orderAt(index - 1), orderAt(index))
}
