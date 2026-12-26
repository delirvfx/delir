import type { DelirDocument, DocumentReader, EntityChange } from '../document/DelirDocument'
import { getParentId, getTrackKey } from '../document/DocumentIndex'
import type { Entity, Keyframe, PublicEntity, TableName } from '../document/schema'
import type { EntityOverrides } from '../evaluator/overlayDocument'

type Listener = () => void

const getEntityKey = (table: TableName, id: string) => `entity/${table}/${id}`
const getChildrenKey = (table: TableName, parentId: string) => `children/${table}/${parentId}`
const getTrackListenerKey = (ownerId: string, paramName: string) => `track/${getTrackKey(ownerId, paramName)}`

/**
 * Entities as seen by apps, including the ones being edited.
 * The same reference is returned until the entity or the list changes.
 */
export class EntityStore {
  private readonly listeners = new Map<string, Set<Listener>>()
  private readonly lists = new Map<string, readonly unknown[]>()

  constructor(
    document: DelirDocument,
    private readonly getDocument: () => DocumentReader,
  ) {
    document.onChange((changes) => this.notifyChanges(changes))
  }

  public get<T extends TableName>(table: T, id: string): PublicEntity<T> | null {
    return this.getDocument().get(table, id)
  }

  /** IDs in the order of the list. Assets and compositions have no parent. */
  public getChildIds(table: TableName, parentId = ''): readonly string[] {
    return this.keepReference(getChildrenKey(table, parentId), this.getDocument().getChildIds(table, parentId))
  }

  /** Keyframes of a parameter in order of time */
  public getTrack(ownerId: string, paramName: string): readonly Keyframe[] {
    return this.keepReference(getTrackListenerKey(ownerId, paramName), this.getDocument().getTrack(ownerId, paramName))
  }

  public subscribe(table: TableName, id: string, listener: Listener): () => void {
    return this.listen(getEntityKey(table, id), listener)
  }

  public subscribeChildIds(table: TableName, parentId: string, listener: Listener): () => void {
    return this.listen(getChildrenKey(table, parentId), listener)
  }

  public subscribeTrack(ownerId: string, paramName: string, listener: Listener): () => void {
    return this.listen(getTrackListenerKey(ownerId, paramName), listener)
  }

  /** Notify the entities that begin or stop being replaced */
  public notifyOverrides(...overrides: EntityOverrides[]) {
    this.notifyChanges(
      overrides.flatMap((entries) =>
        [...entries.values()].map(({ table, id, entity }) => ({ table, id, before: null, after: entity })),
      ),
    )
  }

  /** Return the previous list when it has the same items, because the document can create a list on every reading */
  private keepReference<Item>(key: string, list: readonly Item[]): readonly Item[] {
    const previous = this.lists.get(key) as readonly Item[] | undefined
    if (previous && previous.length === list.length && previous.every((item, i) => item === list[i])) return previous
    this.lists.set(key, list)
    return list
  }

  private notifyChanges(changes: readonly EntityChange[]) {
    const keys = new Set<string>()
    for (const { table, id, before, after } of changes) {
      keys.add(getEntityKey(table, id))
      for (const entity of [before, after]) {
        if (entity) this.addListKeys(keys, table, entity)
      }
    }
    const notified = new Set([...keys].flatMap((key) => [...(this.listeners.get(key) ?? [])]))
    for (const listener of notified) listener()
  }

  private addListKeys(keys: Set<string>, table: TableName, entity: Entity) {
    keys.add(getChildrenKey(table, getParentId(table, entity)))
    if (table === 'keyframes') {
      const { ownerId, paramName } = entity as Keyframe
      keys.add(getTrackListenerKey(ownerId, paramName))
    }
  }

  private listen(key: string, listener: Listener): () => void {
    const listeners = this.listeners.get(key) ?? new Set()
    listeners.add(listener)
    this.listeners.set(key, listeners)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0 && this.listeners.get(key) === listeners) this.listeners.delete(key)
    }
  }
}
