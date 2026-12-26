import { PluginLoadFailException } from '../exceptions'
import defaults from '../helper/defaults'

import { ColorRGB, ColorRGBA, Expression } from '../values'

export type ParameterType =
  'COLOR_RGB' | 'COLOR_RGBA' | 'BOOL' | 'STRING' | 'NUMBER' | 'FLOAT' | 'ENUM' | 'ASSET' | 'CODE'

export interface ParameterTypeDescriptor<T extends ParameterType> {
  type: T
  paramName: string
  label: string
  enabled: boolean
  animatable: boolean
}
export interface ColorRGBTypeDescripter extends ParameterTypeDescriptor<'COLOR_RGB'> {
  defaultValue: () => ColorRGB
}
export interface ColorRGBATypeDescripter extends ParameterTypeDescriptor<'COLOR_RGBA'> {
  defaultValue: () => ColorRGBA
}
export interface BoolTypeDescripter extends ParameterTypeDescriptor<'BOOL'> {
  defaultValue: () => boolean
}
export interface StringTypeDescripter extends ParameterTypeDescriptor<'STRING'> {
  defaultValue: () => string
}
export interface NumberTypeDescripter extends ParameterTypeDescriptor<'NUMBER'> {
  defaultValue: () => number
}
export interface FloatTypeDescripter extends ParameterTypeDescriptor<'FLOAT'> {
  defaultValue: () => number
}
export interface EnumTypeDescripter extends ParameterTypeDescriptor<'ENUM'> {
  selection: string[]
  defaultValue: () => string | null
}
export interface AssetTypeDescripter extends ParameterTypeDescriptor<'ASSET'> {
  extensions: string[]
  defaultValue: () => null
}
export interface CodeTypeDescripter extends ParameterTypeDescriptor<'CODE'> {
  langType: string
  defaultValue: () => Expression
}

export type AnyParameterTypeDescriptor =
  | ColorRGBTypeDescripter
  | ColorRGBATypeDescripter
  | BoolTypeDescripter
  | StringTypeDescripter
  | NumberTypeDescripter
  | FloatTypeDescripter
  | EnumTypeDescripter
  | AssetTypeDescripter
  | CodeTypeDescripter

export class TypeDescriptor {
  public properties: AnyParameterTypeDescriptor[] = []

  public colorRgb(
    paramName: string,
    conf: {
      label: string
      defaultValue?: () => ColorRGB
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    const { defaultValue, label, enabled, animatable } = defaults(conf, {
      defaultValue: () => new ColorRGB(0, 0, 0),
      enabled: true,
      animatable: true,
    })

    this.properties.push({
      type: 'COLOR_RGB',
      paramName,
      defaultValue,
      label,
      enabled,
      animatable,
    })
    return this
  }

  public colorRgba(
    paramName: string,
    conf: {
      label: string
      defaultValue?: () => ColorRGBA
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    const { defaultValue, label, enabled, animatable } = defaults(conf, {
      defaultValue: () => new ColorRGBA(0, 0, 0, 1),
      enabled: true,
      animatable: true,
    })

    this.properties.push({
      type: 'COLOR_RGBA',
      paramName,
      defaultValue,
      label,
      enabled,
      animatable,
    })
    return this
  }

  public bool(
    paramName: string,
    conf: {
      label: string
      defaultValue?: () => boolean
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    const { defaultValue, label, enabled, animatable } = defaults(conf, {
      defaultValue: () => false,
      enabled: true,
      animatable: true,
    })

    this.properties.push({
      type: 'BOOL',
      paramName,
      defaultValue,
      label,
      enabled,
      animatable,
    })
    return this
  }

  public string(
    paramName: string,
    conf: {
      label: string
      defaultValue?: () => string
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    const { defaultValue, label, enabled, animatable } = defaults(conf, {
      defaultValue: () => '',
      enabled: true,
      animatable: true,
    })

    this.properties.push({
      type: 'STRING',
      paramName,
      defaultValue,
      label,
      enabled,
      animatable,
    })
    return this
  }

  public number(
    paramName: string,
    conf: {
      label: string
      defaultValue?: () => number
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    const { defaultValue, label, enabled, animatable } = defaults(conf, {
      defaultValue: () => 0,
      enabled: true,
      animatable: true,
    })

    this.properties.push({
      type: 'NUMBER',
      paramName,
      defaultValue,
      label,
      enabled,
      animatable,
    })
    return this
  }

  public float(
    paramName: string,
    conf: {
      label: string
      defaultValue?: () => number
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    const { defaultValue, label, enabled, animatable } = defaults(conf, {
      defaultValue: () => 0,
      enabled: true,
      animatable: true,
    })

    this.properties.push({
      type: 'FLOAT',
      paramName,
      defaultValue,
      label,
      enabled,
      animatable,
    })
    return this
  }

  public enum(
    paramName: string,
    conf: {
      label: string
      defaultValue?: () => string
      enabled?: boolean
      selection: string[]
    },
  ) {
    const { defaultValue, label, enabled, selection } = defaults(conf, {
      enabled: true,
      defaultValue: () => null,
      selection: [],
    })
    const validSelection = Array.isArray(selection) && selection.every((e) => typeof e === 'string')

    if (!validSelection) {
      throw new PluginLoadFailException('`selection` must be an array of string')
    }

    const realDefaultValue = defaultValue()
    if (realDefaultValue != null && !selection.includes(realDefaultValue)) {
      throw new PluginLoadFailException('Default value not included in selection')
    }

    this.properties.push({
      type: 'ENUM',
      paramName,
      defaultValue,
      label,
      enabled,
      selection,
      animatable: false,
    })
    return this
  }

  public asset(paramName: string, conf: { label: string; enabled?: boolean; extensions: Array<string> }) {
    const { label, enabled, extensions } = defaults(conf, {
      enabled: true,
      extensions: [],
    })

    const validextensions =
      Array.isArray(extensions) && extensions.length > 0 && extensions.every((e) => typeof e === 'string')

    if (!validextensions) {
      throw new PluginLoadFailException('`extensions` must be an array of string and can not to be empty')
    }

    this.properties.push({
      type: 'ASSET',
      paramName,
      label,
      enabled,
      animatable: false,
      defaultValue: () => null,
      extensions,
    })
    return this
  }

  public code(
    paramName: string,
    conf: {
      label: string
      enabled?: boolean
      langType: string
      defaultValue?: () => Expression
    },
  ) {
    const { defaultValue, label, enabled, langType } = defaults(conf, {
      defaultValue: () => new Expression(langType, ''),
      enabled: true,
    })
    this.properties.push({
      type: 'CODE',
      paramName,
      label,
      defaultValue,
      langType,
      enabled,
      animatable: false,
    })
    return this
  }
}

export default class Type {
  public static colorRgb(
    paramName: string,
    option: {
      label: string
      defaultValue?: () => ColorRGB
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    return new TypeDescriptor().colorRgb(paramName, option)
  }

  public static colorRgba(
    paramName: string,
    option: {
      label: string
      defaultValue?: () => ColorRGBA
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    return new TypeDescriptor().colorRgba(paramName, option)
  }

  public static bool(
    paramName: string,
    option: {
      label: string
      defaultValue?: () => boolean
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    return new TypeDescriptor().bool(paramName, option)
  }

  public static string(
    paramName: string,
    option: {
      label: string
      defaultValue?: () => string
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    return new TypeDescriptor().string(paramName, option)
  }

  public static number(
    paramName: string,
    option: {
      label: string
      defaultValue?: () => number
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    return new TypeDescriptor().number(paramName, option)
  }

  public static float(
    paramName: string,
    option: {
      label: string
      defaultValue?: () => number
      enabled?: boolean
      animatable?: boolean
    },
  ) {
    return new TypeDescriptor().float(paramName, option)
  }

  public static asset(paramName: string, option: { label: string; enabled?: boolean; extensions: string[] }) {
    return new TypeDescriptor().asset(paramName, option)
  }

  public static code(
    paramName: string,
    option: {
      label: string
      defaultValue?: () => Expression
      enabled?: boolean
      langType: string
    },
  ) {
    return new TypeDescriptor().code(paramName, option)
  }

  public static none() {
    return new TypeDescriptor()
  }
  constructor() {
    throw new TypeError('Type is can not constructing')
  }
}
export const COLOR_RGB = 'COLOR_RGB'
export const COLOR_RGBA = 'COLOR_RGBA'
export const BOOL = 'BOOL'
export const STRING = 'STRING'
export const NUMBER = 'NUMBER'
export const FLOAT = 'FLOAT'
export const ENUM = 'ENUM'
export const ASSET = 'ASSET'
