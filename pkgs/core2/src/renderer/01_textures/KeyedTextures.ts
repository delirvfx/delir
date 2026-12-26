import type { Size } from '../../geometry/matrix'

export interface StoredPicture {
  texture: GPUTexture
  /** Size on the composition, excluding the margin */
  size: Size
  /** Transparent space around the picture in the texture */
  margin: number
}

interface Entry extends StoredPicture {
  lastUsedFrame: number
}

const BYTES_PER_PIXEL = 4

/** Keeps textures by what they show, and destroys the ones used longest ago over the limit */
export class KeyedTextures {
  private readonly entries = new Map<string, Entry>()
  private frame = 0

  constructor(private readonly maxBytes: number) {}

  public beginFrame() {
    this.frame++
  }

  public get(key: string): StoredPicture | null {
    const entry = this.entries.get(key)
    if (!entry) return null
    entry.lastUsedFrame = this.frame
    return entry
  }

  public set(key: string, picture: StoredPicture): StoredPicture {
    const entry = { ...picture, lastUsedFrame: this.frame }
    this.entries.set(key, entry)
    this.evict()
    return entry
  }

  public clear() {
    for (const { texture } of this.entries.values()) texture.destroy()
    this.entries.clear()
  }

  private evict() {
    const oldestFirst = [...this.entries].sort(([, a], [, b]) => a.lastUsedFrame - b.lastUsedFrame)
    let bytes = oldestFirst.reduce((sum, [, { texture }]) => sum + texture.width * texture.height * BYTES_PER_PIXEL, 0)
    for (const [key, { texture, lastUsedFrame }] of oldestFirst) {
      // What the last frame used is likely to be needed again, destroying it would recreate it on every frame
      if (bytes <= this.maxBytes || lastUsedFrame >= this.frame - 1) return
      bytes -= texture.width * texture.height * BYTES_PER_PIXEL
      texture.destroy()
      this.entries.delete(key)
    }
  }
}
