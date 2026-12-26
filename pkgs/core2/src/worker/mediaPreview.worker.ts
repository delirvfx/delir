import {
  ALL_FORMATS,
  AudioSampleSink,
  EncodedPacketSink,
  Input,
  type InputVideoTrack,
  UrlSource,
  VideoSampleSink,
} from 'mediabunny'
import { RenderingFailedException } from '../exceptions'
import { PeakCollector } from '../mediaPreview/Peaks'
import type { FromMediaPreviewWorker, ToMediaPreviewWorker } from './messages'
import { serializeError } from './serializeError'

/** Pixels of thumbnails, enough for the timeline on screens of a double density */
const THUMBNAIL_HEIGHT = 64
const PEAK_REPORT_INTERVAL_MS = 200
const MAX_VIDEOS = 8

interface Video {
  input: Input
  frames: VideoSampleSink
  packets: EncodedPacketSink
  duration: number
}

const post = (message: FromMediaPreviewWorker, transfer: Transferable[] = []) => postMessage(message, { transfer })

const openMedia = (url: string) => new Input({ source: new UrlSource(url), formats: ALL_FORMATS })

const videos = new Map<string, Promise<Video>>()

const openVideo = async (url: string): Promise<Video> => {
  const input = openMedia(url)
  const track: InputVideoTrack | null = await input.getPrimaryVideoTrack()
  if (!track || !(await track.canDecode())) throw new RenderingFailedException(`The video can't be decoded: ${url}`)
  return {
    input,
    frames: new VideoSampleSink(track),
    packets: new EncodedPacketSink(track),
    duration: await track.computeDuration(),
  }
}

const getVideo = (url: string): Promise<Video> => {
  const video = videos.get(url) ?? openVideo(url)
  // Insert again to keep the map in order of use
  videos.delete(url)
  videos.set(url, video)
  if (videos.size > MAX_VIDEOS) {
    const [[oldestUrl, oldest]] = videos
    videos.delete(oldestUrl)
    oldest.then(({ input }) => input.dispose()).catch(() => {})
  }
  return video
}

const createThumbnail = async (url: string, time: number, interval: number) => {
  const { frames, packets, duration } = await getVideo(url)
  const position = Math.max(0, Math.min(time, duration - 0.001))

  // Decoding a key frame alone is fast. Farther ones would make the neighboring thumbnails the same.
  const keyTime = (await packets.getKeyPacket(position))?.timestamp
  const isNear = keyTime !== undefined && position - keyTime < interval
  using sample = await frames.getSample(isNear ? Math.max(0, keyTime) : position)
  if (!sample) throw new RenderingFailedException(`No frame at ${position} of ${url}`)

  const width = Math.max(1, Math.round((sample.displayWidth / sample.displayHeight) * THUMBNAIL_HEIGHT))
  const canvas = new OffscreenCanvas(width, THUMBNAIL_HEIGHT)
  sample.draw(canvas.getContext('2d')!, 0, 0, width, THUMBNAIL_HEIGHT)
  return { image: canvas.transferToImageBitmap(), duration }
}

/** Report the peaks little by little, because long media take seconds */
const collectPeaks = async (url: string, requestId: number) => {
  const input = openMedia(url)
  try {
    const track = await input.getPrimaryAudioTrack()
    if (!track || !(await track.canDecode())) throw new RenderingFailedException(`The audio can't be decoded: ${url}`)

    const { sampleRate } = track
    const collector = new PeakCollector()
    let reportedAt = performance.now()
    for await (const sample of new AudioSampleSink(track).samples()) {
      const channels = Array.from({ length: sample.numberOfChannels }, (_, planeIndex) => {
        const channel = new Float32Array(sample.numberOfFrames)
        sample.copyTo(channel, { format: 'f32-planar', planeIndex })
        return channel
      })
      sample.close()
      collector.add(channels)

      if (performance.now() - reportedAt < PEAK_REPORT_INTERVAL_MS) continue
      reportedAt = performance.now()
      const peaks = collector.take()
      post({ type: 'peaks', url, sampleRate, peaks }, [peaks.buffer])
    }
    collector.finish()
    const peaks = collector.take()
    post({ type: 'peaks', url, sampleRate, peaks }, [peaks.buffer])
    post({ type: 'peaksCompleted', requestId })
  } finally {
    input.dispose()
  }
}

addEventListener('message', async ({ data }: MessageEvent<ToMediaPreviewWorker>) => {
  const { requestId, url } = data
  try {
    if (data.type === 'collectPeaks') {
      await collectPeaks(url, requestId)
      return
    }
    const { image, duration } = await createThumbnail(url, data.time, data.interval)
    post({ type: 'thumbnail', requestId, image, duration }, [image])
  } catch (e) {
    post({ type: 'error', requestId, error: serializeError(e) })
  }
})
