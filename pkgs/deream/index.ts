import type { MovieFrames } from '@delirvfx/core2/host'
import { registerAacEncoder } from '@mediabunny/aac-encoder'
import {
  AudioSample,
  AudioSampleSource,
  canEncodeAudio,
  canEncodeVideo,
  MovOutputFormat,
  Mp4OutputFormat,
  Output,
  Quality,
  StreamTarget,
  type StreamTargetChunk,
  VideoSample,
  VideoSampleSource,
  WebMOutputFormat,
} from 'mediabunny'

export type { StreamTargetChunk }

export enum RenderingStep {
  Started = 'started',
  Rendering = 'rendering',
  Encoding = 'encoding',
  Completed = 'completed',
}

export interface RenderingProgress {
  step: RenderingStep
  /** number of 0 to 1 */
  progression: number
}

export type ContainerFormat = 'mp4' | 'webm' | 'mov'
export type VideoCodec = 'avc' | 'hevc' | 'vp9' | 'av1'
export type AudioCodec = 'aac' | 'opus' | 'pcm-s16' | 'pcm-f32'

export interface EncodingOption {
  format: ContainerFormat
  vCodec: VideoCodec
  /** Bits per second. Decided by the encoder when null. */
  vBitrate: number | null
  aCodec: AudioCodec
  /** Bits per second. Decided by the encoder when null. */
  aBitrate: number | null
  useAlpha: boolean
}

interface ExportOptions {
  frames: MovieFrames
  encoding: EncodingOption
  /** Chunks have to be written at their `position`. It is closed when the export is completed or failed. */
  destination: WritableStream<StreamTargetChunk>
  onProgress?: (progress: RenderingProgress) => void
}

export const CODECS_BY_FORMAT: Record<ContainerFormat, { video: readonly VideoCodec[]; audio: readonly AudioCodec[] }> =
  {
    mp4: { video: ['avc', 'hevc', 'vp9', 'av1'], audio: ['aac', 'opus'] },
    webm: { video: ['vp9', 'av1'], audio: ['opus'] },
    mov: { video: ['avc', 'hevc'], audio: ['aac', 'pcm-s16', 'pcm-f32'] },
  }

/** Whether the alpha channel can be stored with the format and the codec */
export const canUseAlpha = ({ format, vCodec }: Pick<EncodingOption, 'format' | 'vCodec'>) =>
  format === 'webm' && vCodec === 'vp9'

/** Render a composition and write it as a movie file into the destination */
export const exportMovie = async ({
  frames,
  encoding,
  destination,
  onProgress = () => {},
}: ExportOptions): Promise<void> => {
  const output = new Output({
    format: createOutputFormat(encoding.format),
    target: new StreamTarget(destination, { chunked: true }),
  })

  try {
    onProgress({ step: RenderingStep.Started, progression: 0 })

    const { composition } = frames
    const { framerate, samplingRate, durationFrames } = composition
    const { videoSource, audioSource } = await createSources(composition, encoding)
    output.addVideoTrack(videoSource, { frameRate: framerate })
    output.addAudioTrack(audioSource)
    await output.start()

    const totalSamples = Math.round((durationFrames / framerate) * samplingRate)
    for await (const { frame, image } of frames.render()) {
      using sample = new VideoSample(image, { timestamp: frame / framerate, duration: 1 / framerate })
      // Written alternately with pictures, so that the output doesn't have to keep a whole track in memory
      if (frame % framerate === 0) {
        await addAudio(frames, audioSource, Math.round((frame / framerate) * samplingRate), totalSamples)
      }
      await videoSource.add(sample)
      onProgress({ step: RenderingStep.Rendering, progression: (frame + 1) / durationFrames })
    }

    onProgress({ step: RenderingStep.Encoding, progression: 0 })
    await output.finalize()
    onProgress({ step: RenderingStep.Completed, progression: 1 })
  } catch (e) {
    await output.cancel()
    // The output takes the destination on its start, so nobody closes it when failed before that
    if (!destination.locked) await destination.abort(e)
    throw e
  }
}

/** Mix and write the second that begins at the sample */
const addAudio = async (frames: MovieFrames, source: AudioSampleSource, begin: number, totalSamples: number) => {
  const { samplingRate } = frames.composition
  const length = Math.min(samplingRate, totalSamples - begin)
  if (length <= 0) return

  const channels = await frames.mix(begin, length)
  const data = new Float32Array(length * channels.length)
  channels.forEach((channel, ch) => data.set(channel, length * ch))
  using sample = new AudioSample({
    data,
    format: 'f32-planar',
    numberOfChannels: channels.length,
    sampleRate: samplingRate,
    timestamp: begin / samplingRate,
  })
  await source.add(sample)
}

const createOutputFormat = (format: ContainerFormat) => {
  switch (format) {
    case 'mp4':
      return new Mp4OutputFormat()
    case 'webm':
      return new WebMOutputFormat()
    case 'mov':
      return new MovOutputFormat()
  }
}

const createSources = async (composition: MovieFrames['composition'], encoding: EncodingOption) => {
  const { format, vCodec, vBitrate, aCodec, aBitrate, useAlpha } = encoding
  const codecs = CODECS_BY_FORMAT[format]

  if (!codecs.video.includes(vCodec) || !codecs.audio.includes(aCodec)) {
    throw new Error(`${format} can't contain the combination of ${vCodec} and ${aCodec}`)
  }

  if (useAlpha && !canUseAlpha(encoding)) {
    throw new Error(`Alpha channel is not supported with ${vCodec} in ${format}`)
  }

  const videoConfig = {
    quality: createQuality(vBitrate),
    alpha: useAlpha ? ('keep' as const) : ('discard' as const),
  }

  if (
    !(await canEncodeVideo(vCodec, {
      ...videoConfig,
      width: composition.width,
      height: composition.height,
      frameRate: composition.framerate,
    }))
  ) {
    throw new Error(
      `${vCodec} video of ${composition.width}x${composition.height} can't be encoded in this environment`,
    )
  }

  return {
    videoSource: new VideoSampleSource({ ...videoConfig, codec: vCodec }),
    audioSource: new AudioSampleSource({
      codec: aCodec,
      quality: createQuality(aBitrate),
      transform: { sampleRate: await selectSampleRate(composition, encoding) },
    }),
  }
}

/** Pick the sampling rate of the composition, or the one that every codec supports if it isn't encodable */
const selectSampleRate = async (composition: MovieFrames['composition'], { aCodec, aBitrate }: EncodingOption) => {
  if (aCodec === 'aac' && !(await canEncodeAudio('aac'))) registerAacEncoder()

  for (const sampleRate of [composition.samplingRate, FALLBACK_SAMPLE_RATE]) {
    const encodable = await canEncodeAudio(aCodec, {
      numberOfChannels: composition.audioChannels,
      sampleRate,
      quality: createQuality(aBitrate),
    })
    if (encodable) return sampleRate
  }

  throw new Error(`${aCodec} audio can't be encoded in this environment`)
}

const createQuality = (bitrate: number | null) => new Quality(bitrate === null ? 'high' : { bitrate })

const FALLBACK_SAMPLE_RATE = 48_000
