import { IDENTITY } from '../../geometry/matrix'
import type { Compositor } from '../00_gpu/Compositor'
import { FrameRecorder } from '../00_gpu/FrameRecorder'
import type { Gpu } from '../00_gpu/Gpu'

/** Passes pictures between textures and canvases, for effects that don't use WebGPU */
export class CanvasBridge {
  private readonly canvas = new OffscreenCanvas(1, 1)
  private readonly context: GPUCanvasContext

  constructor(
    private readonly gpu: Gpu,
    private readonly compositor: Compositor,
  ) {
    this.context = this.canvas.getContext('webgpu')!
  }

  /** Draw a texture into a new 2D canvas */
  public toCanvas(texture: GPUTexture): OffscreenCanvas {
    this.show(texture)
    const canvas = new OffscreenCanvas(texture.width, texture.height)
    canvas.getContext('2d', { willReadFrequently: false })!.drawImage(this.canvas, 0, 0)
    return canvas
  }

  public toImageBitmap(texture: GPUTexture): ImageBitmap {
    this.show(texture)
    return this.canvas.transferToImageBitmap()
  }

  private show(texture: GPUTexture) {
    const { width, height } = texture
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width
      this.canvas.height = height
      this.context.configure({ device: this.gpu.device, format: this.gpu.format, alphaMode: 'premultiplied' })
    }
    const recorder = new FrameRecorder(this.gpu)
    const target = this.context.getCurrentTexture()
    recorder.clear(target)
    this.compositor.draw(
      recorder.getPass(target),
      target,
      { type: 'texture', texture },
      { size: target, matrix: IDENTITY, opacity: 1 },
    )
    recorder.finish()
  }
}
