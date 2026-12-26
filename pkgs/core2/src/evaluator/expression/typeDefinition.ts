/** Type definitions of the variables available in expressions, for code editors */
export const expressionContextTypeDefinition = `
interface ColorRGB {
  /**
   * @param red Red value between 0 to 255
   * @param green Green value between 0 to 255
   * @param blue Blue value between 0 to 255
   */
  new (red: number, green: number, blue: number): ColorRGB;

  readonly red: number
  readonly green: number
  readonly blue: number
}

interface ColorRGBA {
  /**
   * @param red Red value between 0 to 255
   * @param green Green value between 0 to 255
   * @param blue Blue value between 0 to 255
   * @param alpha Alpha value between 0 to 1
   */
  new (red: number, green: number, blue: number, alpha: number): ColorRGBA()

  readonly red: number
  readonly green: number
  readonly blue: number
  readonly alpha: number
}

declare const ColorRGB: ColorRGB;
declare const ColorRGBA: ColorRGBA;

interface CompositionAttributes {
    width: number
    height: number
    time: number
    frame: number
    duration: number
    durationFrames: number
    audioBuffer: Float32Array[] | null
}

interface ClipAttributes {
    time: number
    frame: number
    params: Readonly<{ [paramName: string]: any }>
    effect(referenceName: string): EffectProxy
}

interface EffectProxy {
    params: { [paramName: string]: any }
}

declare const thisComp: CompositionAttributes
declare const thisClip: ClipAttributes
declare const currentValue: any
`
