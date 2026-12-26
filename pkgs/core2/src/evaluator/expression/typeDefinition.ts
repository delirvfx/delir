import type { AnyParameterTypeDescriptor } from '../../params/TypeDescriptor'

export interface ExpressionTypes {
  clipParams: readonly AnyParameterTypeDescriptor[]
  /** Parameters of the effects of the clip that have a reference name */
  effectParams: Record<string, readonly AnyParameterTypeDescriptor[]>
  /** Parameter that the expression is for. Null in scripts, where `currentValue` doesn't exist. */
  target: AnyParameterTypeDescriptor | null
}

/** Create type definitions of the variables available in expressions, for code editors */
export const createExpressionTypeDefinition = ({ clipParams, effectParams, target }: ExpressionTypes): string => `
${COMMON_TYPE_DEFINITION}
interface ClipParams ${createParamsType(clipParams)}

interface EffectParams {
${Object.entries(effectParams)
  .map(([referenceName, params]) => `  ${JSON.stringify(referenceName)}: ${createParamsType(params)}`)
  .join('\n')}
}
${target ? `\n/** Value before applying the expression */\ndeclare const currentValue: ${createValueType(target)}` : ''}
`

const createParamsType = (descriptors: readonly AnyParameterTypeDescriptor[]) => {
  const members = descriptors.map(
    (descriptor) =>
      `  /** ${descriptor.label.replaceAll('*/', '')} */\n  readonly ${JSON.stringify(descriptor.paramName)}: ${createValueType(descriptor)}`,
  )
  return `{\n${members.join('\n')}\n}`
}

const createValueType = (descriptor: AnyParameterTypeDescriptor): string => {
  switch (descriptor.type) {
    case 'NUMBER':
    case 'FLOAT':
      return 'number'
    case 'BOOL':
      return 'boolean'
    case 'STRING':
      return 'string'
    case 'ENUM':
      return [...descriptor.selection.map((value) => JSON.stringify(value)), 'null'].join(' | ')
    case 'COLOR_RGB':
      return 'ColorRGB'
    case 'COLOR_RGBA':
      return 'ColorRGBA'
    case 'ASSET':
      return 'Asset | null'
    case 'CODE':
      return 'Code'
  }
}

const COMMON_TYPE_DEFINITION = `
declare class ColorRGB {
  /**
   * @param red Red value between 0 to 255
   * @param green Green value between 0 to 255
   * @param blue Blue value between 0 to 255
   */
  constructor(red?: number, green?: number, blue?: number)

  readonly red: number
  readonly green: number
  readonly blue: number
  toCSSColor(): string
}

declare class ColorRGBA {
  /**
   * @param red Red value between 0 to 255
   * @param green Green value between 0 to 255
   * @param blue Blue value between 0 to 255
   * @param alpha Alpha value between 0 to 1
   */
  constructor(red?: number, green?: number, blue?: number, alpha?: number)

  readonly red: number
  readonly green: number
  readonly blue: number
  readonly alpha: number
  toCSSColor(): string
}

interface Asset {
  readonly id: string
  readonly name: string
  readonly fileType: string
  /** URL to load the file */
  readonly path: string
}

interface Code {
  readonly language: string
  readonly code: string
}

declare const thisComp: {
  readonly width: number
  readonly height: number
  /** Seconds from the beginning of the composition */
  readonly time: number
  /** Frames from the beginning of the composition */
  readonly frame: number
  /** Length in seconds */
  readonly duration: number
  readonly durationFrames: number
  /** Samples of each channel at the frame */
  readonly audioBuffer: Float32Array[] | null
}

declare const thisClip: {
  /** Seconds from the beginning of the composition */
  readonly time: number
  /** Frames from the beginning of the composition */
  readonly frame: number
  /** Values before applying expressions */
  readonly params: ClipParams
  /** Get an effect of the clip by its reference name */
  effect<Name extends keyof EffectParams>(referenceName: Name): { readonly params: EffectParams[Name] }
}
`
