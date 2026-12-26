import { RenderingFailedException } from '../../exceptions'
import { TexturePool } from './TexturePool'
import { BufferArena } from './BufferArena'

/** Device and what is shared by all drawing on it */
export class Gpu {
  /** Format of canvases that needs no conversion on showing */
  public readonly format = navigator.gpu.getPreferredCanvasFormat()
  public readonly textures: TexturePool
  public readonly buffers: BufferArena

  public static async create(): Promise<Gpu> {
    const adapter = await navigator.gpu?.requestAdapter()
    if (!adapter) throw new RenderingFailedException('WebGPU is not available')
    return new Gpu(await adapter.requestDevice())
  }

  private constructor(public readonly device: GPUDevice) {
    this.textures = new TexturePool(device, this.format)
    this.buffers = new BufferArena(device)
  }

  /** Create a texture to keep a picture over frames, which the caller has to destroy */
  public createTextureFrom(source: ImageBitmap | OffscreenCanvas): GPUTexture {
    const texture = this.device.createTexture({
      size: [source.width, source.height],
      format: this.format,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    })
    this.upload(source, texture)
    return texture
  }

  public upload(source: ImageBitmap | OffscreenCanvas | VideoFrame, texture: GPUTexture) {
    this.device.queue.copyExternalImageToTexture({ source }, { texture, premultipliedAlpha: true }, [
      texture.width,
      texture.height,
    ])
  }

  public destroy() {
    this.device.destroy()
  }
}
