import type { ParamValue } from '../document/schema'

/** Request to apply an effect outside of the engine, such as in another process */
export interface ExternalEffectRequest {
  requestId: number
  /** ID of the plugin */
  processor: string
  effectId: string
  params: Record<string, ParamValue>
  /** Seconds from the beginning of the clip */
  time: number
  /** Length of the composition in seconds */
  duration: number
  framerate: number
  width: number
  height: number
  channelOrder: 'rgba' | 'bgra'
  /** Rows from the top without gaps. Colors have 8 bits for each channel, and are premultiplied by alpha. */
  pixels: Uint8Array
}

export type ExternalEffectResponse =
  /** The picture has the requested size, and its colors are premultiplied by alpha */
  { requestId: number; image: VideoFrame } | { requestId: number; error: string }

/**
 * Ports used directly by a worker that draws frames, so that pictures don't pass the main thread.
 * They are separated by the direction, because responses can come from another place than where requests go.
 */
export interface ExternalEffectPorts {
  requests: MessagePort
  responses: MessagePort
}
