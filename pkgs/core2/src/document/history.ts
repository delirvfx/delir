import type * as Y from 'yjs'
import type { DelirDocument, EntityChange } from './DelirDocument'

export interface HistoryState {
  canUndo: boolean
  canRedo: boolean
}

export interface HistoryGroup {
  end(): void
}

/** Undo history. Every transaction becomes one step unless a group is open. */
export class History {
  private readonly undoManager: Y.UndoManager
  private readonly listeners = new Set<() => void>()
  private state: HistoryState = { canUndo: false, canRedo: false }
  private openGroup: HistoryGroup | null = null

  constructor(private readonly document: DelirDocument) {
    this.undoManager = document.createUndoManager()
    for (const event of ['stack-item-added', 'stack-item-popped', 'stack-cleared'] as const) {
      this.undoManager.on(event, () => this.updateState())
    }
  }

  /** The same object is returned until it changes */
  public getState(): HistoryState {
    return this.state
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  /** Undo a step and return what it changed */
  public undo(): EntityChange[] {
    return this.step(() => this.undoManager.undo())
  }

  public redo(): EntityChange[] {
    return this.step(() => this.undoManager.redo())
  }

  /**
   * Join all changes until `end` into one step, for an operation that spans several events.
   * Groups don't nest, opening another one closes the current one.
   */
  public beginGroup(): HistoryGroup {
    this.closeGroup()
    this.undoManager.stopCapturing()
    this.undoManager.captureTimeout = Number.POSITIVE_INFINITY

    const group = {
      end: () => {
        if (this.openGroup === group) this.closeGroup()
      },
    }
    this.openGroup = group
    return group
  }

  public clear() {
    this.closeGroup()
    this.undoManager.clear()
  }

  public destroy() {
    this.undoManager.destroy()
    this.listeners.clear()
  }

  private step(run: () => void): EntityChange[] {
    this.closeGroup()
    const changes: EntityChange[] = []
    const unsubscribe = this.document.onChange((made) => changes.push(...made))
    run()
    unsubscribe()
    return changes
  }

  private closeGroup() {
    if (!this.openGroup) return
    this.openGroup = null
    this.undoManager.captureTimeout = 0
    this.undoManager.stopCapturing()
  }

  private updateState() {
    const canUndo = this.undoManager.canUndo()
    const canRedo = this.undoManager.canRedo()
    if (canUndo === this.state.canUndo && canRedo === this.state.canRedo) return
    this.state = { canUndo, canRedo }
    for (const listener of this.listeners) listener()
  }
}
