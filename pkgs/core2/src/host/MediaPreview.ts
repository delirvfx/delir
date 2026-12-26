import type { DocumentReader } from '../document/DelirDocument'
import type { Clip, ClipId, ParamValue } from '../document/schema'
import { calcValueAt } from '../evaluator/keyframe/calcValueAt'
import { framesToPixels, type TimelineView } from '../geometry/timeline'
import { createColumns, SAMPLES_PER_PEAK, type WaveformColumns } from '../mediaPreview/Peaks'
import { calcThumbnailInterval, listThumbnailTiles } from '../mediaPreview/thumbnailTiles'
import { CLIP_TYPES } from '../params/clipTypes'
import type { AssetResolver } from '../params/values'
import type { FromMediaPreviewWorker, ToMediaPreviewWorker } from '../worker/messages'
import type { Preview } from './Preview'
import { WorkerClient } from './WorkerClient'

/** Part of a clip on the timeline, in pixels from its beginning */
export interface ClipRange {
  left: number
  right: number
}

export interface ClipThumbnail {
  /** Position from the beginning of the clip */
  left: number
  width: number
  /** Null until it is created */
  image: ImageBitmap | null
}

interface Sound {
  sampleRate: number
  /** Grows by doubling, so that reports don't copy all of it every time */
  peaks: Int8Array
  length: number
}

interface ThumbnailRequest {
  url: string
  time: number
  interval: number
}

/** A thumbnail of a wide video uses about 30 KB */
const MAX_THUMBNAILS = 1000
/** Older requests are for parts that were scrolled out */
const MAX_WAITING_THUMBNAILS = 200
/** Used until the size of the video is known */
const DEFAULT_ASPECT_RATIO = 16 / 9

/** Waveforms and frames of media to show on clips. Effects and values of the clip aren't applied. */
export class MediaPreview {
  private readonly worker: WorkerClient<ToMediaPreviewWorker, Exclude<FromMediaPreviewWorker, { type: 'peaks' }>>
  private readonly listeners = new Set<() => void>()
  private readonly sounds = new Map<string, Sound | 'loading' | 'failed'>()
  private readonly videos = new Map<string, { aspectRatio: number; duration: number } | 'failed'>()
  private readonly thumbnails = new Map<string, ImageBitmap>()
  /** In order of the time when they were wanted */
  private readonly waiting = new Map<string, ThumbnailRequest>()
  private isCreating = false

  constructor(
    private readonly getDocument: () => DocumentReader,
    private readonly resolveAsset: AssetResolver,
    private readonly preview: Preview,
  ) {
    const worker = new Worker(new URL('../worker/mediaPreview.worker.ts', import.meta.url), { type: 'module' })
    this.worker = new WorkerClient(worker)
    worker.addEventListener('message', ({ data }: MessageEvent<FromMediaPreviewWorker>) => {
      if (data.type === 'peaks') this.appendPeaks(data)
    })
    preview.subscribe(() => void this.createThumbnails())
  }

  /** Listen to waveforms and thumbnails that became available */
  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  /** Get a column for each pixel. Null when the clip has no sound, or it isn't loaded yet. */
  public getWaveform(clipId: ClipId, view: TimelineView, { left, right }: ClipRange): WaveformColumns | null {
    const media = this.getMedia(clipId, 'audio')
    if (!media) return null

    const sound = this.sounds.get(media.url)
    if (!sound) void this.loadSound(media.url)
    if (!sound || typeof sound === 'string') return null

    const peaksPerSecond = sound.sampleRate / SAMPLES_PER_PEAK
    const pixelsPerSecond = framesToPixels(view, view.framerate)
    return createColumns(sound.peaks.subarray(0, sound.length), {
      begin: ((media.params.startTime as number) + left / pixelsPerSecond) * peaksPerSecond,
      step: peaksPerSecond / pixelsPerSecond,
      count: Math.max(0, Math.ceil(right - left)),
    })
  }

  /** Get frames placed side by side. Null when the clip has no video. */
  public getThumbnails(
    clipId: ClipId,
    view: TimelineView,
    { range, height }: { range: ClipRange; height: number },
  ): ClipThumbnail[] | null {
    const media = this.getMedia(clipId, 'video')
    const video = media && this.videos.get(media.url)
    if (!media || video === 'failed') return null

    const { url, params } = media
    const rate = (params.playbackRate as number) / 100
    if (rate <= 0) return null

    const width = height * (video?.aspectRatio ?? DEFAULT_ASPECT_RATIO)
    const pixelsPerSecond = framesToPixels(view, view.framerate)
    const interval = calcThumbnailInterval((width / pixelsPerSecond) * rate)
    const toMediaTime = (left: number) => {
      const time = Math.max(0, (params.offsetTime as number) + (left / pixelsPerSecond) * rate)
      if (!video) return time
      return params.loop ? time % video.duration : Math.min(time, video.duration)
    }

    return listThumbnailTiles({ range, tileWidth: width, interval, toMediaTime }).map(({ left, index }) => {
      const key = `${url}/${interval}/${index}`
      const image = this.thumbnails.get(key) ?? null
      if (!image) this.want(key, { url, time: index * interval, interval })
      return { left, width, image }
    })
  }

  /** Forget everything, because the project was replaced */
  public clear() {
    this.waiting.clear()
    this.sounds.clear()
    this.videos.clear()
    for (const image of this.thumbnails.values()) image.close()
    this.thumbnails.clear()
  }

  public destroy() {
    this.worker.destroy()
    this.clear()
    this.listeners.clear()
  }

  /** URL of the media that the clip plays, and the parameters that are constant during the clip */
  private getMedia(clipId: ClipId, renderer: Clip['renderer']) {
    const document = this.getDocument()
    const clip = document.get('clips', clipId)
    if (clip?.renderer !== renderer) return null

    const params: Record<string, ParamValue> = Object.fromEntries(
      CLIP_TYPES[renderer].parameters.properties
        .filter(({ animatable }) => !animatable)
        .map((descriptor) => [
          descriptor.paramName,
          calcValueAt(descriptor, document.getTrack(clipId, descriptor.paramName), 0),
        ]),
    )
    const { source } = params
    const asset = typeof source === 'object' && source?.type === 'asset' ? this.resolveAsset(source.assetId) : null
    return asset && { url: asset.path, params }
  }

  private async loadSound(url: string) {
    this.sounds.set(url, 'loading')
    try {
      await this.worker.request<'peaksCompleted'>({ type: 'collectPeaks', url } as Omit<
        ToMediaPreviewWorker,
        'requestId'
      >)
    } catch {
      // The clip is shown without a waveform
      if (this.sounds.get(url) === 'loading') this.sounds.set(url, 'failed')
    }
  }

  private appendPeaks({ url, sampleRate, peaks }: Extract<FromMediaPreviewWorker, { type: 'peaks' }>) {
    const existing = this.sounds.get(url)
    // Reports of media before `clear`
    if (!existing || existing === 'failed') return

    const sound = existing === 'loading' ? { sampleRate, peaks: new Int8Array(0), length: 0 } : existing
    if (sound.length + peaks.length > sound.peaks.length) {
      const extended = new Int8Array(Math.max(sound.peaks.length * 2, sound.length + peaks.length))
      extended.set(sound.peaks.subarray(0, sound.length))
      sound.peaks = extended
    }
    sound.peaks.set(peaks, sound.length)
    sound.length += peaks.length
    this.sounds.set(url, sound)
    this.notify()
  }

  private want(key: string, request: ThumbnailRequest) {
    // Insert again, because what was wanted last is on the screen now
    this.waiting.delete(key)
    this.waiting.set(key, request)
    if (this.waiting.size > MAX_WAITING_THUMBNAILS) this.waiting.delete(this.waiting.keys().next().value!)
    void this.createThumbnails()
  }

  /** Create one at a time, leaving decoders to the preview while it is playing */
  private async createThumbnails() {
    if (this.isCreating) return
    this.isCreating = true
    while (this.waiting.size > 0 && !this.preview.getState().isPlaying) {
      const [key, { url, time, interval }] = [...this.waiting].at(-1)!
      this.waiting.delete(key)
      try {
        const { image, duration } = await this.worker.request<'thumbnail'>({
          type: 'createThumbnail',
          url,
          time,
          interval,
        } as Omit<ToMediaPreviewWorker, 'requestId'>)
        this.videos.set(url, { aspectRatio: image.width / image.height, duration })
        this.keepThumbnail(key, image)
      } catch {
        this.videos.set(url, 'failed')
        for (const [key, request] of this.waiting) if (request.url === url) this.waiting.delete(key)
      }
      this.notify()
    }
    this.isCreating = false
  }

  private keepThumbnail(key: string, image: ImageBitmap) {
    this.thumbnails.set(key, image)
    if (this.thumbnails.size <= MAX_THUMBNAILS) return
    const [[oldestKey, oldest]] = this.thumbnails
    oldest.close()
    this.thumbnails.delete(oldestKey)
  }

  private notify() {
    for (const listener of this.listeners) listener()
  }
}
