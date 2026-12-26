import type { Gpu } from './Gpu'

/** Records the commands of a frame, joining the draws into the same texture into one pass */
export class FrameRecorder {
  private commandEncoder: GPUCommandEncoder | null = null
  private pass: { encoder: GPURenderPassEncoder; target: GPUTexture } | null = null
  private readonly resources: { close(): void }[] = []

  constructor(private readonly gpu: Gpu) {}

  /** Encoder to record other commands than draws. The open pass is ended. */
  public get encoder(): GPUCommandEncoder {
    this.endPass()
    this.commandEncoder ??= this.gpu.device.createCommandEncoder()
    return this.commandEncoder
  }

  /** Pass to draw over the current content of the texture */
  public getPass(target: GPUTexture): GPURenderPassEncoder {
    if (this.pass?.target === target) return this.pass.encoder
    return this.beginPass(target, { loadOp: 'load' })
  }

  public clear(target: GPUTexture, clearValue: GPUColor = [0, 0, 0, 0]) {
    this.beginPass(target, { loadOp: 'clear', clearValue })
  }

  /** Close the resource when the frame was finished */
  public closeOnFinish(resource: { close(): void }) {
    this.resources.push(resource)
  }

  /**
   * Submit what was recorded.
   * This must be called before waiting for anything, because imported video frames expire with the current task.
   */
  public submit() {
    this.endPass()
    if (this.commandEncoder) this.gpu.device.queue.submit([this.commandEncoder.finish()])
    this.commandEncoder = null
  }

  /** Submit the rest of the frame and close the resources used by it */
  public finish() {
    this.submit()
    this.closeResources()
  }

  /** Throw away the recorded commands */
  public discard() {
    this.pass = null
    this.commandEncoder = null
    this.closeResources()
  }

  private beginPass(
    target: GPUTexture,
    operation: Pick<GPURenderPassColorAttachment, 'loadOp' | 'clearValue'>,
  ): GPURenderPassEncoder {
    const encoder = this.encoder.beginRenderPass({
      colorAttachments: [{ view: target.createView(), storeOp: 'store', ...operation }],
    })
    this.pass = { encoder, target }
    return encoder
  }

  private endPass() {
    this.pass?.encoder.end()
    this.pass = null
  }

  private closeResources() {
    for (const resource of this.resources.splice(0)) resource.close()
  }
}
