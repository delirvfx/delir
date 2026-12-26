const MIN_SLOT_BYTES = 256

/**
 * Lends uniform buffers for a frame.
 * Every write gets its own buffer, because a buffer written twice before submitting has only the last data.
 */
export class UniformArena {
  private readonly slots: GPUBuffer[] = []
  private cursor = 0

  constructor(private readonly device: GPUDevice) {}

  public write(data: BufferSource): GPUBufferBinding {
    const index = this.cursor++
    const size = Math.ceil(data.byteLength / 16) * 16
    let buffer = this.slots[index]
    if (!buffer || buffer.size < size) {
      buffer?.destroy()
      buffer = this.device.createBuffer({
        size: Math.max(size, MIN_SLOT_BYTES),
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      })
      this.slots[index] = buffer
    }
    this.device.queue.writeBuffer(buffer, 0, data as BufferSource & ArrayBufferView<ArrayBuffer>)
    return { buffer, size }
  }

  /** Reuse all buffers. Call this after the commands using them were submitted. */
  public rewind() {
    this.cursor = 0
  }
}
