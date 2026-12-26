import type { AssetId, ParamValue } from '../document/schema'
import { ColorRGB, ColorRGBA, Expression } from '../values'
import type { AnyParameterTypeDescriptor } from './TypeDescriptor'

/** Asset given to clips and effects as a parameter */
export interface ResolvedAsset {
  id: AssetId
  name: string
  fileType: string
  /** URL that the runtime environment can load */
  path: string
}

/** Value given to clips, effects and expressions */
export type RuntimeValue = number | boolean | string | ColorRGB | ColorRGBA | Expression | ResolvedAsset | null

export type RuntimeValues = Record<string, RuntimeValue>

export type AssetResolver = (assetId: AssetId) => ResolvedAsset | null

export const toRuntimeValue = (value: ParamValue, resolveAsset: AssetResolver): RuntimeValue => {
  if (value === null || typeof value !== 'object') return value
  switch (value.type) {
    case 'rgb':
      return new ColorRGB(value.r, value.g, value.b)
    case 'rgba':
      return new ColorRGBA(value.r, value.g, value.b, value.a)
    case 'expression':
      return new Expression(value.language, value.code)
    case 'asset':
      return resolveAsset(value.assetId)
  }
}

/** Convert a value for saving or sending to another thread. Assets are not convertible. */
export const toParamValue = (value: unknown): ParamValue => {
  if (value instanceof ColorRGBA) return { type: 'rgba', r: value.r, g: value.g, b: value.b, a: value.a }
  if (value instanceof ColorRGB) return { type: 'rgb', r: value.r, g: value.g, b: value.b }
  if (value instanceof Expression) return { type: 'expression', language: value.language, code: value.code }
  return (value ?? null) as ParamValue
}

export const getDefaultValue = (descriptor: AnyParameterTypeDescriptor): ParamValue =>
  toParamValue(descriptor.defaultValue?.())
