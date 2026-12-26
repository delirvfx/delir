export interface RenderingStatus {
  readonly time: number
  readonly frame: number
  readonly durationFrame: number
  readonly samplingRate: number
}

export interface IRenderingStreamObserver {
  onStateChanged?: (status: RenderingStatus) => void
  /** Rendering waits for the returned promise. The canvas is reused for the next frame. */
  onFrame?: (canvas: HTMLCanvasElement, status: RenderingStatus) => void | Promise<void>
  /** Rendering waits for the returned promise. The buffers are reused for the next buffering. */
  onAudioBuffered?: (buffers: Float32Array<ArrayBuffer>[], status: RenderingStatus) => void | Promise<void>
}
