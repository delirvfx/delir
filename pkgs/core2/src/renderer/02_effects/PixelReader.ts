import type { Gpu } from '../00_gpu/Gpu'

const BYTES_PER_PIXEL = 4
/** Required by WebGPU */
const ROW_ALIGNMENT = 256

/** Reads pictures back from the GPU */
export class PixelReader {
  private buffer: GPUBuffer | null = null

  constructor(private readonly gpu: Gpu) {}

  /**
   * Give the pixels of a texture to the function, which can use them only until it returns.
   * Only one texture can be read at a time.
   */
  public async read(texture: GPUTexture, use: (pixels: Uint8Array) => void) {
    const { width, height } = texture
    const { device } = this.gpu
    const rowBytes = width * BYTES_PER_PIXEL
    const bytesPerRow = Math.ceil(rowBytes / ROW_ALIGNMENT) * ROW_ALIGNMENT

    const size = bytesPerRow * height
    if (this.buffer?.size !== size) {
      this.buffer?.destroy()
      this.buffer = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
    }
    const buffer = this.buffer
    const encoder = device.createCommandEncoder()
    encoder.copyTextureToBuffer({ texture }, { buffer, bytesPerRow }, [width, height])
    device.queue.submit([encoder.finish()])

    await buffer.mapAsync(GPUMapMode.READ)
    try {
      const rows = new Uint8Array(buffer.getMappedRange())
      use(bytesPerRow === rowBytes ? rows : removeGaps(rows, bytesPerRow, rowBytes))
    } finally {
      buffer.unmap()
    }
  }
}

const removeGaps = (rows: Uint8Array, bytesPerRow: number, rowBytes: number): Uint8Array => {
  const height = rows.length / bytesPerRow
  const pixels = new Uint8Array(rowBytes * height)
  for (let y = 0; y < height; y++) {
    pixels.set(rows.subarray(y * bytesPerRow, y * bytesPerRow + rowBytes), y * rowBytes)
  }
  return pixels
}
