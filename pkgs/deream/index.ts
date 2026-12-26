import { Engine, type Entity, type PluginRegistry } from '@delirvfx/core'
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
  project: Entity.Project
  rootCompId: string
  pluginRegistry: PluginRegistry
  encoding: EncodingOption
  ignoreMissingEffect?: boolean
  assetUrlResolver?: (path: string) => string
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
  project,
  rootCompId,
  pluginRegistry,
  encoding,
  ignoreMissingEffect,
  assetUrlResolver,
  destination,
  onProgress = () => {},
}: ExportOptions): Promise<void> => {
  const output = new Output({
    format: createOutputFormat(encoding.format),
    target: new StreamTarget(destination, { chunked: true }),
  })

  try {
    onProgress({ step: RenderingStep.Started, progression: 0 })

    const comp = project.findComposition(rootCompId)
    if (!comp) throw new Error('Project not contains specified composition')

    const { videoSource, audioSource } = await createSources(comp, encoding)
    output.addVideoTrack(videoSource, { frameRate: comp.framerate })
    output.addAudioTrack(audioSource)
    await output.start()

    const engine = new Engine.Engine()
    engine.pluginRegistry = pluginRegistry
    if (assetUrlResolver) engine.assetUrlResolver = assetUrlResolver
    engine.setProject(project)

    const totalSamples = Math.round((comp.durationFrames / comp.framerate) * comp.samplingRate)

    engine.setStreamObserver({
      onStateChanged: ({ frame, durationFrame }) => {
        onProgress({ step: RenderingStep.Rendering, progression: Math.min(frame / durationFrame, 1) })
      },
      onFrame: async (canvas, { frame }) => {
        // The engine renders frames up to `durationFrames` inclusive, but the last one is out of the movie
        if (frame >= comp.durationFrames) return

        using sample = new VideoSample(canvas, {
          timestamp: frame / comp.framerate,
          duration: 1 / comp.framerate,
        })
        await videoSource.add(sample)
      },
      onAudioBuffered: async (buffers, { time }) => {
        // The buffer always has a full length even if the movie ends in the middle of it
        const beginSample = Math.round(time * comp.samplingRate)
        const length = Math.min(buffers[0].length, totalSamples - beginSample)
        if (length <= 0) return

        const data = new Float32Array(length * buffers.length)
        buffers.forEach((buffer, ch) => data.set(buffer.subarray(0, length), length * ch))

        using sample = new AudioSample({
          data,
          format: 'f32-planar',
          numberOfChannels: buffers.length,
          sampleRate: comp.samplingRate,
          timestamp: beginSample / comp.samplingRate,
        })
        await audioSource.add(sample)
      },
    })

    await engine.renderSequencial(rootCompId, {
      loop: false,
      ignoreMissingEffect,
      enableAlpha: encoding.useAlpha,
      realtime: false,
      audioBufferSizeSecond: 1,
    })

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

const createSources = async (comp: Entity.Composition, encoding: EncodingOption) => {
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
      width: comp.width,
      height: comp.height,
      frameRate: comp.framerate,
    }))
  ) {
    throw new Error(`${vCodec} video of ${comp.width}x${comp.height} can't be encoded in this environment`)
  }

  return {
    videoSource: new VideoSampleSource({ ...videoConfig, codec: vCodec }),
    audioSource: new AudioSampleSource({
      codec: aCodec,
      quality: createQuality(aBitrate),
      transform: { sampleRate: await selectSampleRate(comp, encoding) },
    }),
  }
}

/** Pick the sampling rate of the composition, or the one that every codec supports if it isn't encodable */
const selectSampleRate = async (comp: Entity.Composition, { aCodec, aBitrate }: EncodingOption) => {
  if (aCodec === 'aac' && !(await canEncodeAudio('aac'))) registerAacEncoder()

  for (const sampleRate of [comp.samplingRate, FALLBACK_SAMPLE_RATE]) {
    const encodable = await canEncodeAudio(aCodec, {
      numberOfChannels: comp.audioChannels,
      sampleRate,
      quality: createQuality(aBitrate),
    })
    if (encodable) return sampleRate
  }

  throw new Error(`${aCodec} audio can't be encoded in this environment`)
}

const createQuality = (bitrate: number | null) => new Quality(bitrate === null ? 'high' : { bitrate })

const FALLBACK_SAMPLE_RATE = 48_000
