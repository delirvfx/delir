import type { CompositionId } from '../document/schema'
import type { DocumentEvaluatorStack } from '../evaluator/DocumentEvaluatorStack'
import type { CompositionInfo, EvaluatedClip } from '../evaluator/FrameScene'
import { AudioReader } from '../media/AudioReader'
import type { ResolvedAsset } from '../params/values'
import { RESAMPLING_MARGIN, resample } from './resample'

const MAX_READERS = 32

/** Mixes the sounds of a composition */
export class AudioMixer {
  private readonly readers = new Map<string, AudioReader>()

  constructor(private readonly evaluators: DocumentEvaluatorStack) {}

  /** Mix samples from the position on the composition, and return them for each channel */
  public async mix(compositionId: CompositionId, begin: number, length: number): Promise<Float32Array<ArrayBuffer>[]> {
    const scenes: { frame: number; clips: EvaluatedClip[] }[] = []
    const first = this.evaluate(compositionId, 0)
    if (!first) return []

    const { composition } = first
    const { samplingRate, framerate, audioChannels } = composition
    const samplesPerFrame = samplingRate / framerate
    const lastFrame = Math.floor((begin + length - 1) / samplesPerFrame)
    for (let frame = Math.floor(begin / samplesPerFrame); frame <= lastFrame; frame++) {
      scenes.push({ frame, clips: this.evaluate(compositionId, frame)?.clips ?? [] })
    }

    const mixed = Array.from({ length: audioChannels }, () => new Float32Array(length))
    for (const clipId of new Set(scenes.flatMap(({ clips }) => clips.map((clip) => clip.clipId)))) {
      const states = scenes.flatMap(({ frame, clips }) => {
        const clip = clips.find((clip) => clip.clipId === clipId)
        return clip ? [{ frame, clip }] : []
      })
      const from = Math.max(begin, Math.round(states[0].frame * samplesPerFrame))
      const to = Math.min(begin + length, Math.round((states.at(-1)!.frame + 1) * samplesPerFrame))
      const sound = await this.readClip(states[0], composition, from, to - from)
      if (!sound) continue

      const gains = states.map(({ clip }) => Math.max(0, Math.min((clip.params.volume as number) / 100, 1)))
      mixed.forEach((output, ch) => {
        for (let i = 0; i < to - from; i++) {
          const position = (from + i) / samplesPerFrame - states[0].frame
          const index = Math.min(Math.floor(position), gains.length - 1)
          const gain = gains[index] + ((gains[index + 1] ?? gains[index]) - gains[index]) * (position - index)
          output[from - begin + i] += getChannelSample(sound, ch, audioChannels, i) * gain
        }
      })
    }
    return mixed
  }

  /** Forget files, because they could be replaced */
  public clear() {
    for (const reader of this.readers.values()) reader.destroy()
    this.readers.clear()
  }

  private evaluate(compositionId: CompositionId, frame: number) {
    return this.evaluators.evaluate(compositionId, frame, null, ({ renderer }) => renderer === 'audio')
  }

  private async readClip(
    { frame, clip }: { frame: number; clip: EvaluatedClip },
    { samplingRate, framerate }: CompositionInfo,
    begin: number,
    length: number,
  ): Promise<Float32Array[] | null> {
    const source = clip.params.source as ResolvedAsset | null
    if (!source) return null

    const reader = this.getReader(clip.clipId, source.path)
    const sampleRate = await reader.getSampleRate()
    const placedTime = (frame - clip.frameOnClip) / framerate
    const position = (begin / samplingRate - placedTime + (clip.params.startTime as number)) * sampleRate
    const step = sampleRate / samplingRate

    const readBegin = Math.floor(position) - RESAMPLING_MARGIN
    const channels = await reader.read(readBegin, Math.ceil(length * step) + RESAMPLING_MARGIN * 2 + 1)
    if (step === 1 && Number.isInteger(position)) {
      return channels.map((channel) => channel.subarray(RESAMPLING_MARGIN, RESAMPLING_MARGIN + length))
    }
    return channels.map((channel) => resample(channel, position - readBegin, step, length))
  }

  private getReader(clipId: string, url: string) {
    const key = `${clipId}/${url}`
    const reader = this.readers.get(key) ?? new AudioReader(url)
    // Insert again to keep the map in order of use
    this.readers.delete(key)
    this.readers.set(key, reader)
    if (this.readers.size > MAX_READERS) {
      const [[oldestKey, oldest]] = this.readers
      this.readers.delete(oldestKey)
      oldest.destroy()
    }
    return reader
  }
}

/** Give a mono sound to every channel, and join all channels for a mono composition */
const getChannelSample = (sound: Float32Array[], channel: number, channelCount: number, index: number) => {
  if (channelCount === 1 && sound.length > 1) {
    return sound.reduce((sum, samples) => sum + samples[index], 0) / sound.length
  }
  return (sound[channel] ?? sound[0])[index]
}
