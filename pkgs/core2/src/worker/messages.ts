import type { CompositionId, EffectId } from '../document/schema'
import type { Size } from '../geometry/matrix'
import type { EncodeOptions, ProjectFile } from '../io/projectFile'
import type { ExternalEffectPorts } from '../plugin/externalEffect'
import type { PluginSource } from '../plugin/PluginRegistry'
import type { RenderOptions } from '../renderer/04_frame/FrameRenderer'
import type { SerializedError } from './serializeError'

/** Keeps the replica of the document in a worker the same as the original */
export type ReplicaMessage =
  /** Whole state or difference of the document */
  | { type: 'update'; update: Uint8Array }
  /** Data of an evaluator stage */
  | { type: 'setEvaluatorState'; evaluatorId: string; state: unknown }
  /** Loadable URLs of assets, by their ID */
  | { type: 'setAssetUrls'; urls: Record<string, string> }
  | { type: 'registerPlugins'; plugins: PluginSource[] }

export interface RenderTarget {
  compositionId: CompositionId
  frame: number
}

export type ToRenderWorker =
  | ReplicaMessage
  | ({ type: 'render'; jobId: number; options: RenderOptions; audioBuffer: Float32Array[] | null } & RenderTarget)
  /** Has to be sent before the frames that use external effects */
  | { type: 'connectExternalEffects'; ports: ExternalEffectPorts }
  /** Skip jobs that aren't started yet */
  | { type: 'cancel'; jobIds: number[] }
  | { type: 'hostResponse'; requestId: number; image?: ImageBitmap; error?: SerializedError }

export type HostRequest =
  | ({ type: 'drawSketch'; clipId: string; audioBuffer: Float32Array[] | null } & RenderTarget)
  | ({ type: 'applyEffect'; clipId: string; effectId: EffectId; image: ImageBitmap } & RenderTarget)
  | { type: 'decodeImage'; url: string }

export type FromRenderWorker =
  | {
      type: 'frame'
      jobId: number
      image: VideoFrame
      contentSizes: Map<string, Size>
      effectErrors: Map<EffectId, string>
    }
  | { type: 'error'; jobId: number; error: SerializedError }
  | { type: 'cancelled'; jobId: number }
  | { type: 'hostRequest'; requestId: number; request: HostRequest }

export type ToAudioWorker =
  ReplicaMessage | { type: 'mix'; requestId: number; compositionId: CompositionId; begin: number; length: number }

export type FromAudioWorker =
  | { type: 'mixed'; requestId: number; channels: Float32Array<ArrayBuffer>[] }
  | { type: 'error'; requestId: number; error: SerializedError }

export type ToSaveWorker =
  | ReplicaMessage
  | { type: 'encode'; requestId: number; options: EncodeOptions }
  | { type: 'decode'; requestId: number; bytes: Uint8Array }

export type FromSaveWorker =
  | { type: 'encoded'; requestId: number; bytes: Uint8Array<ArrayBuffer> }
  | { type: 'decoded'; requestId: number; file: ProjectFile }
  | { type: 'error'; requestId: number; error: SerializedError }

export type ToMediaPreviewWorker =
  | { type: 'collectPeaks'; requestId: number; url: string }
  /** `interval` is how far the frame can be from the time, in seconds */
  | { type: 'createThumbnail'; requestId: number; url: string; time: number; interval: number }

export type FromMediaPreviewWorker =
  /** Continuation of the peaks reported before */
  | { type: 'peaks'; url: string; sampleRate: number; peaks: Int8Array<ArrayBuffer> }
  | { type: 'peaksCompleted'; requestId: number }
  | { type: 'thumbnail'; requestId: number; image: ImageBitmap; duration: number }
  | { type: 'error'; requestId: number; error: SerializedError }
