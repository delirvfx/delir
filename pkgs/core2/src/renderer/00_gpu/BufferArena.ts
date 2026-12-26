const MIN_SLOT_BYTES = 256

/**
 * Lends buffers for uniforms and storages for a frame.
 * Every write gets its own buffer, because a buffer written twice before submitting has only the last data.
 */
export class BufferArena {
  private readonly slots: GPUBuffer[] = []
  private cursor = 0

  constructor(private readonly device: GPUDevice) {}

  public writeUniform(data: BufferSource): GPUBufferBinding {
    return this.write(data, 16)
  }

  public writeStorage(data: BufferSource): GPUBufferBinding {
    return this.write(data, 4)
  }

  /** Reuse all buffers. Call this after the commands using them were submitted. */
  public rewind() {
    this.cursor = 0
  }

  private write(data: BufferSource, alignment: number): GPUBufferBinding {
    const index = this.cursor++
    const size = Math.ceil(data.byteLength / alignment) * alignment
    let buffer = this.slots[index]
    if (!buffer || buffer.size < size) {
      buffer?.destroy()
      buffer = this.device.createBuffer({
        size: Math.max(size, MIN_SLOT_BYTES),
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      })
      this.slots[index] = buffer
    }
    this.device.queue.writeBuffer(buffer, 0, data as BufferSource & ArrayBufferView<ArrayBuffer>)
    return { buffer, size }
  }
}
