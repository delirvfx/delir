interface Slot {
  index: number
  /** Null until the first picture is drawn */
  surface: { id: number; handle: Buffer } | null
}

export interface SurfaceAddon {
  /** Find a surface of another process. The caller has to release it. */
  lookup(id: number): Buffer | null
  release(handle: Buffer): void
}

/** Pictures wait on the GPU of the page after they are drawn, so more than one is needed to draw the next meanwhile */
const MAX_SLOTS = 8

/** Lends surfaces to draw into, whose content is kept until they are returned */
export class SurfacePool {
  private readonly idle: Slot[] = Array.from({ length: MAX_SLOTS }, (_, index) => ({ index, surface: null }))
  private readonly waiting: ((slot: Slot) => void)[] = []

  constructor(private readonly addon: SurfaceAddon) {}

  public async borrow(): Promise<Slot> {
    return this.idle.pop() ?? new Promise((resolve) => this.waiting.push(resolve))
  }

  public giveBack(slot: Slot) {
    const next = this.waiting.shift()
    if (next) next(slot)
    else this.idle.push(slot)
  }

  /** Get the handle of the surface that was drawn for the slot */
  public getHandle(slot: Slot, surfaceId: number): Buffer {
    if (slot.surface?.id === surfaceId) return slot.surface.handle

    if (slot.surface) this.addon.release(slot.surface.handle)
    slot.surface = null
    const handle = this.addon.lookup(surfaceId)
    if (!handle) throw new Error('The picture drawn by the OpenFX plugin is not found')
    slot.surface = { id: surfaceId, handle }
    return handle
  }
}
