import type { SharedTextureHandle } from 'electron'
import type { OpenedSurface, OpenSurface, SurfaceReference } from './surface'

interface Slot {
  index: number
  /** Null until the first picture is drawn */
  opened: { key: string; surface: OpenedSurface } | null
}

/** Pictures wait on the GPU of the page after they are drawn, so more than one is needed to draw the next meanwhile */
const MAX_SLOTS = 8

/** Lends surfaces to draw into, whose content is kept until they are returned */
export class SurfacePool {
  private readonly idle: Slot[] = Array.from({ length: MAX_SLOTS }, (_, index) => ({ index, opened: null }))
  private readonly waiting: ((slot: Slot) => void)[] = []

  constructor(private readonly openSurface: OpenSurface) {}

  public async borrow(): Promise<Slot> {
    return this.idle.pop() ?? new Promise((resolve) => this.waiting.push(resolve))
  }

  public giveBack(slot: Slot) {
    const next = this.waiting.shift()
    if (next) next(slot)
    else this.idle.push(slot)
  }

  /** Get the handle of what the process of the ID drew for the slot */
  public getHandle(slot: Slot, reference: SurfaceReference, pid: number): SharedTextureHandle {
    const key = JSON.stringify([pid, reference])
    if (slot.opened?.key !== key) {
      slot.opened?.surface.close()
      slot.opened = null
      slot.opened = { key, surface: this.openSurface(reference, pid) }
    }
    return slot.opened.surface.handle
  }
}
