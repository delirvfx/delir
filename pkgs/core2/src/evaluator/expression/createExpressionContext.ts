import { proxyDeepFreeze } from '../../helper/proxyFreeze'
import type { RuntimeValues } from '../../params/values'
import type { CompositionInfo } from '../FrameScene'

export interface ExpressionSource {
  composition: CompositionInfo
  /** Frame on the composition */
  frame: number
  /** Frame from the beginning of the clip */
  frameOnClip: number
  audioBuffer: Float32Array[] | null
  /** Parameters of the clip before applying expressions */
  clipParams: RuntimeValues
  /** Parameters of the effects of the clip that have a reference name */
  effectParams: Record<string, RuntimeValues>
}

/** Variables given to expressions and scripts */
export const createExpressionContext = ({
  composition,
  frame,
  frameOnClip,
  audioBuffer,
  clipParams,
  effectParams,
}: ExpressionSource) => {
  const { width, height, framerate, durationFrames } = composition

  return {
    console,
    thisComp: {
      width,
      height,
      time: frame / framerate,
      frame,
      duration: durationFrames / framerate,
      durationFrames,
      audioBuffer,
    },
    thisClip: {
      time: frameOnClip / framerate,
      frame: frameOnClip,
      params: proxyDeepFreeze(clipParams),
      effect: (referenceName: string) => {
        if (!Object.hasOwn(effectParams, referenceName)) {
          throw new Error(`Referenced effect ${referenceName} not found`)
        }
        return { params: proxyDeepFreeze(effectParams[referenceName]) }
      },
    },
  }
}
