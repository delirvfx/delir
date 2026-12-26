import type { EvaluatedClip } from '../../evaluator/FrameScene'
import { getClipFrame } from '../../geometry/clipFrame'
import { multiply, type Size, translation } from '../../geometry/matrix'
import { VideoReader } from '../../media/VideoReader'
import type { ResolvedAsset } from '../../params/values'
import type { ColorRGB } from '../../values'
import type { LayerContent, LayerPlacement } from '../00_gpu/Compositor'
import type { FrameRecorder } from '../00_gpu/FrameRecorder'
import type { Gpu } from '../00_gpu/Gpu'
import { drawText, getTextKey } from '../01_textures/drawText'
import { KeyedTextures } from '../01_textures/KeyedTextures'
import type { HostBridge } from '../HostBridge'

const MAX_IMAGE_BYTES = 256 * 1024 * 1024
const MAX_TEXT_BYTES = 32 * 1024 * 1024
/** Each reader keeps a decoder, and the number of decoders is limited by the hardware */
const MAX_VIDEO_READERS = 6

export interface ClipPicture {
  content: LayerContent
  placement: LayerPlacement
  /** Size of the content before the placement */
  contentSize: Size
}

/** Loads what clips show */
export class ClipContents {
  private readonly images = new KeyedTextures(MAX_IMAGE_BYTES)
  private readonly texts = new KeyedTextures(MAX_TEXT_BYTES)
  private readonly videos = new Map<string, VideoReader>()

  constructor(
    private readonly gpu: Gpu,
    private readonly host: HostBridge,
  ) {}

  public beginFrame() {
    this.images.beginFrame()
    this.texts.beginFrame()
  }

  /**
   * Get the picture of a clip, or null when it shows nothing.
   * `purpose` separates decoders, so that reading other frames doesn't interrupt the continuous reading.
   */
  public async load(
    clip: EvaluatedClip,
    recorder: FrameRecorder,
    purpose: 'current' | 'required',
  ): Promise<ClipPicture | null> {
    const { composition } = clip.expressionSource
    const opacity = Math.max(0, Math.min(clip.params.opacity as number, 100)) / 100
    const place = (content: LayerContent, contentSize: Size, margin = 0): ClipPicture => {
      const { size, matrix } = getClipFrame(clip.renderer, clip.params, contentSize, composition)!
      return {
        content,
        contentSize,
        placement: {
          size: { width: size.width + margin * 2, height: size.height + margin * 2 },
          matrix: margin === 0 ? matrix : multiply(matrix, translation(-margin, -margin)),
          opacity,
        },
      }
    }

    switch (clip.renderer) {
      case 'solid': {
        const { r, g, b } = clip.params.color as ColorRGB
        return place({ type: 'color', color: [r / 255, g / 255, b / 255, 1] }, composition)
      }
      case 'image': {
        const source = clip.params.source as ResolvedAsset | null
        if (!source) return null
        const { texture, size } = await this.loadImage(source)
        return place({ type: 'texture', texture }, size)
      }
      case 'text': {
        const picture = this.loadText(clip)
        return picture && place({ type: 'texture', texture: picture.texture }, picture.size, picture.margin)
      }
      case 'video': {
        const frame = await this.loadVideoFrame(clip, purpose)
        if (!frame) return null
        recorder.closeOnFinish(frame)
        return place({ type: 'video', frame }, { width: frame.displayWidth, height: frame.displayHeight })
      }
      case 'p5js': {
        const { frame, audioBuffer } = clip.expressionSource
        const target = { compositionId: composition.id, clipId: clip.clipId, frame }
        const image = await this.host.drawSketch(target, audioBuffer)
        const texture = this.gpu.textures.acquire(image.width, image.height)
        this.gpu.upload(image, texture)
        image.close()
        recorder.closeOnFinish({ close: () => this.gpu.textures.release(texture) })
        return place({ type: 'texture', texture }, composition)
      }
      default:
        return null
    }
  }

  /** Forget loaded files, because they could be replaced */
  public clear() {
    this.images.clear()
    this.texts.clear()
    for (const reader of this.videos.values()) void reader.destroy()
    this.videos.clear()
  }

  private async loadImage({ path, fileType }: ResolvedAsset) {
    const stored = this.images.get(path)
    if (stored) return stored

    const image = fileType === 'svg' ? await this.host.decodeImage(path) : await decodeImage(path)
    const { width, height } = image
    const picture = this.images.set(path, {
      texture: this.gpu.createTextureFrom(image),
      size: { width, height },
      margin: 0,
    })
    image.close()
    return picture
  }

  private loadText({ params }: EvaluatedClip) {
    const key = getTextKey(params)
    const stored = this.texts.get(key)
    if (stored) return stored
    const drawn = drawText(params)
    if (!drawn) return null
    const { canvas, size, margin } = drawn
    return this.texts.set(key, { texture: this.gpu.createTextureFrom(canvas), size, margin })
  }

  private loadVideoFrame(clip: EvaluatedClip, purpose: string) {
    const { source, offsetTime, playbackRate, loop } = clip.params as {
      source: ResolvedAsset | null
      offsetTime: number
      playbackRate: number
      loop: boolean
    }
    if (!source) return null
    const time = offsetTime + (clip.frameOnClip / clip.expressionSource.composition.framerate) * (playbackRate / 100)
    return this.getVideoReader(`${purpose}/${clip.clipId}/${source.path}`, source.path).getFrame(time, { loop })
  }

  private getVideoReader(key: string, url: string) {
    const reader = this.videos.get(key) ?? new VideoReader(url)
    // Insert again to keep the map in order of use
    this.videos.delete(key)
    this.videos.set(key, reader)
    if (this.videos.size > MAX_VIDEO_READERS) {
      const [[oldestKey, oldest]] = this.videos
      this.videos.delete(oldestKey)
      void oldest.destroy()
    }
    return reader
  }
}

const decodeImage = async (url: string) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Image not found (URL: ${url})`)
  return createImageBitmap(await response.blob())
}
