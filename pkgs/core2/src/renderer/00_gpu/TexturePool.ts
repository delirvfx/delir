/** Frames that a texture may stay unused before it is destroyed */
const MAX_IDLE_FRAMES = 60

interface IdleTexture {
  texture: GPUTexture
  idleSince: number
}

/** Recycles textures of intermediate pictures, because allocating large textures on every frame is slow */
export class TexturePool {
  private readonly idle = new Map<string, IdleTexture[]>()
  private readonly lent = new Set<GPUTexture>()
  private frame = 0

  constructor(
    private readonly device: GPUDevice,
    private readonly format: GPUTextureFormat,
  ) {}

  public acquire(width: number, height: number): GPUTexture {
    const texture =
      this.idle.get(getKey(width, height))?.pop()?.texture ??
      this.device.createTexture({
        size: [width, height],
        format: this.format,
        usage:
          GPUTextureUsage.TEXTURE_BINDING |
          GPUTextureUsage.RENDER_ATTACHMENT |
          GPUTextureUsage.COPY_DST |
          GPUTextureUsage.COPY_SRC,
      })
    this.lent.add(texture)
    return texture
  }

  /**
   * Return a texture when no more commands that read it will be recorded.
   * Commands recorded before run in order, so the texture is reusable at once.
   */
  public release(texture: GPUTexture) {
    if (!this.lent.delete(texture)) return
    const key = getKey(texture.width, texture.height)
    const textures = this.idle.get(key) ?? []
    textures.push({ texture, idleSince: this.frame })
    this.idle.set(key, textures)
  }

  /** Take a texture out of the pool. The caller has to destroy it. */
  public detach(texture: GPUTexture) {
    this.lent.delete(texture)
  }

  /** Destroy textures unused for a while. Call this while no commands are being recorded. */
  public beginFrame() {
    this.frame++
    for (const [key, textures] of this.idle) {
      const kept = textures.filter(({ texture, idleSince }) => {
        const isExpired = this.frame - idleSince > MAX_IDLE_FRAMES
        if (isExpired) texture.destroy()
        return !isExpired
      })
      if (kept.length > 0) this.idle.set(key, kept)
      else this.idle.delete(key)
    }
  }

  /** Take back everything lent, after a frame failed halfway */
  public recover() {
    for (const texture of [...this.lent]) this.release(texture)
  }
}

const getKey = (width: number, height: number) => `${width}x${height}`
