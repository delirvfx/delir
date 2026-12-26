import type { Composition } from '../../Entity'
import type DependencyResolver from '../DependencyResolver'
import type WebGLContext from '../WebGL/WebGLContext'

export interface IRenderContextBase {
  time: number
  timeOnComposition: number

  frame: number
  frameOnComposition: number

  // Composition properties
  width: number
  height: number
  framerate: number
  durationFrames: number
  samplingRate: number
  audioChannels: number
  neededSamples: number
  isAudioBufferingNeeded: boolean
  transparentBackground: boolean

  rootComposition: Readonly<Composition>

  resolver: DependencyResolver

  // Destinations
  destCanvas: HTMLCanvasElement
  destAudioBuffer: Float32Array<ArrayBuffer>[]
  audioContext: OfflineAudioContext
  gl: WebGLContext
}
