import type { ColorRGB, ColorRGBA } from '../../Values'
import { runInSandbox } from './runInSandbox'

interface ExpressionVMOption {
  filename?: string
}

interface CompositionAttributes {
  width: number
  height: number
  time: number
  frame: number
  duration: number
  durationFrames: number
  audioBuffer: Float32Array<ArrayBuffer>[] | null
}

interface ClipAttributes {
  time: number
  frame: number
  params: Readonly<{ [paramName: string]: any }>
  effect(referenceName: string): EffectAttributes
}

interface EffectAttributes {
  params: { [paramName: string]: any }
}

export interface ExpressionContext {
  ColorRGB: typeof ColorRGB
  ColorRGBA: typeof ColorRGBA
  currentValue: any
  thisComp: CompositionAttributes
  thisClip: ClipAttributes
}

export default class ExpressionVM {
  public static execute<Result = any>(
    code: string,
    context: ExpressionContext,
    options: ExpressionVMOption = {},
  ): Result {
    return runInSandbox(code, { console, ...context }, options)
  }
}
