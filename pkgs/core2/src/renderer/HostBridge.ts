import type { CompositionId, EffectId } from '../document/schema'
import type { ExternalEffectRequest } from '../plugin/externalEffect'

/** Work that is possible only outside of the worker */
export interface HostBridge {
  /** Draw a p5.js sketch, continuing from the frames before */
  drawSketch(
    target: { compositionId: CompositionId; clipId: string; frame: number },
    audioBuffer: Float32Array[] | null,
  ): Promise<ImageBitmap>
  /** Apply an effect whose plugin doesn't support workers */
  applyEffect(
    target: { compositionId: CompositionId; clipId: string; effectId: EffectId; frame: number },
    image: ImageBitmap,
  ): Promise<ImageBitmap>
  /** The receiver has to close the picture */
  applyExternalEffect(request: Omit<ExternalEffectRequest, 'requestId'>): Promise<VideoFrame>
  /** Decode an image of a format that workers can't decode */
  decodeImage(url: string): Promise<ImageBitmap>
}
