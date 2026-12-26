import type { Delir } from '@delirvfx/core2'
import type { ClipId } from '@delirvfx/core2/document'

const EMPTY: readonly ClipId[] = Object.freeze([])

/** Clips selected by the user. The ones removed from the document are left out. */
export class Selection {
  private selectedIds: readonly ClipId[] = EMPTY
  private existingIds: readonly ClipId[] = EMPTY
  private readonly listeners = new Set<() => void>()

  constructor(private readonly delir: Delir) {}

  /** The same array is returned until the selection changes */
  public getClipIds(): readonly ClipId[] {
    const ids = this.selectedIds.filter((id) => this.delir.entities.get('clips', id))
    if (ids.length !== this.existingIds.length || ids.some((id, i) => id !== this.existingIds[i])) {
      this.existingIds = ids
    }
    return this.existingIds
  }

  public set(clipIds: readonly ClipId[]) {
    if (clipIds.length === this.selectedIds.length && clipIds.every((id, i) => id === this.selectedIds[i])) return
    this.selectedIds = clipIds
    for (const listener of this.listeners) listener()
  }

  /** Select the clips that aren't selected, and deselect the others */
  public toggle(clipIds: readonly ClipId[]) {
    const current = this.getClipIds()
    this.set([...current.filter((id) => !clipIds.includes(id)), ...clipIds.filter((id) => !current.includes(id))])
  }

  /** Listen to selecting. Removing selected clips isn't notified, because `entities` notifies it. */
  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }
}
