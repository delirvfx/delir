import * as Y from 'yjs'
import { DocumentIndex, getParentId, sortSiblings } from './DocumentIndex'
import {
  type Clip,
  type Entity,
  type EntityByTable,
  type Keyframe,
  type ProjectData,
  TABLE_NAMES,
  type TableName,
} from './schema'

export interface EntityChange {
  table: TableName
  id: string
  before: Entity | null
  after: Entity | null
}

/** Entities of a document, in the way that evaluation reads them */
export interface DocumentReader {
  get<T extends TableName>(table: T, id: string): EntityByTable[T] | null
  getChildIds(table: TableName, parentId?: string): readonly string[]
  getTrack(ownerId: string, paramName: string): readonly Keyframe[]
  findClipsAt(layerId: string, frame: number): Clip[]
}

type Tables = { [T in TableName]: Y.Map<EntityByTable[T]> }
type PendingChanges = Map<string, { table: TableName; id: string; entity: Entity | null }>

/** Origin of changes that are recorded in the undo history */
const EDIT_ORIGIN = Symbol('edit')
const LOAD_ORIGIN = Symbol('load')

/**
 * Entities of a project stored in a Yjs document.
 * Entities are never modified in place, so changes are detectable by comparing references.
 */
export class DelirDocument implements DocumentReader {
  public readonly ydoc = new Y.Doc()
  private readonly tables: Tables
  private readonly index: DocumentIndex
  private readonly changeListeners = new Set<(changes: EntityChange[]) => void>()
  private readonly updateListeners = new Set<(update: Uint8Array) => void>()
  /** Changes of the running `transact`, written into Yjs at once when it succeeded */
  private pending: PendingChanges | null = null

  constructor(data?: ProjectData) {
    this.tables = Object.fromEntries(TABLE_NAMES.map((name) => [name, this.ydoc.getMap(name)])) as unknown as Tables
    this.index = new DocumentIndex((table, id) => this.tables[table].get(id) ?? null)

    let changes: EntityChange[] = []
    for (const table of TABLE_NAMES) {
      this.tables[table].observe(({ changes: { keys }, target }) => {
        for (const [id, { oldValue }] of keys) {
          const before = (oldValue as Entity | undefined) ?? null
          const after = (target.get(id) as Entity | undefined) ?? null
          this.index.update(table, id, before, after)
          changes.push({ table, id, before, after })
        }
      })
    }
    this.ydoc.on('update', (update: Uint8Array) => {
      // Replicas get the update first, because listeners of changes can request them to draw the changed document
      for (const listener of this.updateListeners) listener(update)

      const notified = changes
      changes = []
      for (const listener of this.changeListeners) listener(notified)
    })

    if (data) this.load(data)
  }

  public get<T extends TableName>(table: T, id: string): EntityByTable[T] | null {
    const pending = this.pending?.get(`${table}/${id}`)
    if (pending) return pending.entity as EntityByTable[T] | null
    return this.tables[table].get(id) ?? null
  }

  public getChildIds(table: TableName, parentId = ''): readonly string[] {
    if (!this.pending || this.pending.size === 0) return this.index.getChildIds(table, parentId)

    const entities = this.index
      .getChildIds(table, parentId)
      .filter((id) => !this.pending!.has(`${table}/${id}`))
      .map((id): Entity => this.get(table, id)!)
    for (const change of this.pending.values()) {
      if (change.table === table && change.entity && getParentId(table, change.entity) === parentId) {
        entities.push(change.entity)
      }
    }
    return sortSiblings(table, entities).map(({ id }) => id)
  }

  public getTrack(ownerId: string, paramName: string): readonly Keyframe[] {
    if (!this.pending || this.pending.size === 0) return this.index.getTrack(ownerId, paramName)
    return this.getChildIds('keyframes', ownerId)
      .map((id) => this.get('keyframes', id)!)
      .filter((keyframe) => keyframe.paramName === paramName)
  }

  public findClipsAt(layerId: string, frame: number): Clip[] {
    return this.index.findClipsAt(layerId, frame)
  }

  /**
   * Write the changes made in the function as one step of the undo history.
   * Nothing is written when it throws. A nested call joins the outer one.
   */
  public transact<Result>(fn: () => Result): Result {
    if (this.pending) return fn()

    const pending: PendingChanges = new Map()
    this.pending = pending
    let result: Result
    try {
      result = fn()
    } finally {
      this.pending = null
    }

    this.ydoc.transact(() => {
      for (const { table, id, entity } of pending.values()) {
        // Writing the same entity would leave an undo step that does nothing
        if (JSON.stringify(entity) !== JSON.stringify(this.get(table, id))) this.write(table, id, entity)
      }
    }, EDIT_ORIGIN)
    return result
  }

  public put<T extends TableName>(table: T, entity: EntityByTable[T]) {
    this.change(table, entity.id, entity)
  }

  public delete(table: TableName, id: string) {
    this.change(table, id, null)
  }

  /** Create the undo history. Changes made before this are not undoable. */
  public createUndoManager(): Y.UndoManager {
    return new Y.UndoManager(Object.values(this.tables) as Y.Map<any>[], {
      // Join no changes only because they are close in time
      captureTimeout: 0,
      trackedOrigins: new Set([EDIT_ORIGIN]),
    })
  }

  public encodeState(): Uint8Array {
    return Y.encodeStateAsUpdate(this.ydoc)
  }

  public applyUpdate(update: Uint8Array) {
    Y.applyUpdate(this.ydoc, update, LOAD_ORIGIN)
  }

  public toData(): ProjectData {
    return Object.fromEntries(TABLE_NAMES.map((name) => [name, [...this.tables[name].values()]])) as ProjectData
  }

  public onChange(listener: (changes: EntityChange[]) => void): () => void {
    this.changeListeners.add(listener)
    return () => void this.changeListeners.delete(listener)
  }

  /** Listen to the differences to be applied to replicas */
  public onUpdate(listener: (update: Uint8Array) => void): () => void {
    this.updateListeners.add(listener)
    return () => void this.updateListeners.delete(listener)
  }

  public destroy() {
    this.changeListeners.clear()
    this.updateListeners.clear()
    this.ydoc.destroy()
  }

  /** Replace all entities. This isn't recorded in the undo history. */
  public load(data: ProjectData) {
    this.ydoc.transact(() => {
      for (const map of Object.values(this.tables)) map.clear()
      for (const table of TABLE_NAMES) {
        for (const entity of data[table]) this.write(table, entity.id, entity)
      }
    }, LOAD_ORIGIN)
  }

  private change(table: TableName, id: string, entity: Entity | null) {
    if (!this.pending) throw new Error('The document can be changed only in `transact`')
    this.pending.set(`${table}/${id}`, { table, id, entity })
  }

  private write(table: TableName, id: string, entity: Entity | null) {
    const map = this.tables[table] as Y.Map<Entity>
    if (entity) map.set(id, entity)
    else map.delete(id)
  }
}
