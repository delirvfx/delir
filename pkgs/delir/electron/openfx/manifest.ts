import type { ParamValue } from '@delirvfx/core2/document'
import type { PluginSource } from '@delirvfx/core2/plugin'

/** Effect that `openfx-host` found */
export interface OpenFxManifest {
  id: string
  name: string
  version: string
  params: OpenFxParam[]
}

export type OpenFxParam = { id: string; name: string; /** Joined by slashes */ group: string } & (
  | { type: 'slider'; default: number; min: number; max: number; integer: boolean }
  | { type: 'angle'; default: number }
  | { type: 'checkbox'; default: boolean }
  | { type: 'popup'; default: number; options: string[] }
  /** Position as a ratio to the size of the picture */
  | { type: 'point'; default: [number, number] }
  | { type: 'point3'; default: [number, number, number] }
  | { type: 'color'; default: [number, number, number, number] }
  | { type: 'layer' }
  | { type: 'text'; default: string }
  /** Data that only the plugin understands */
  | { type: 'hidden'; default: string }
)

/** Parameter of the engine, as arguments of `TypeDescriptor` */
interface ParamDeclaration {
  method: 'float' | 'number' | 'bool' | 'enum' | 'colorRgba' | 'string'
  paramName: string
  label: string
  defaultValue: number | boolean | string | number[]
  selection?: string[]
}

const PROCESSOR_PREFIX = 'openfx:'
const AXES = ['x', 'y', 'z']

export const createProcessorId = ({ id }: OpenFxManifest) => `${PROCESSOR_PREFIX}${id}`

/** Create a plugin of the engine that provides the parameters of the effect */
export const createPluginSource = (manifest: OpenFxManifest): PluginSource => ({
  packageJson: {
    name: createProcessorId(manifest),
    // Versions of OpenFX plugins are not semantic ones
    version: '0.0.0',
    engines: { '@delirvfx/core2': '*' },
    delir: { name: manifest.name, type: 'post-effect', runtime: 'external' },
  },
  script: `
    const { TypeDescriptor, Values } = require('@delirvfx/core2/plugin')
    const declarations = ${JSON.stringify(manifest.params.flatMap(declareParams))}

    exports.provideParameters = () => {
      const parameters = new TypeDescriptor()
      for (const { method, paramName, label, defaultValue, selection } of declarations) {
        parameters[method](paramName, {
          label,
          selection,
          defaultValue: () => (method === 'colorRgba' ? new Values.ColorRGBA(...defaultValue) : defaultValue),
        })
      }
      return parameters
    }
  `,
  filename: `${createProcessorId(manifest)}.js`,
})

const declareParams = (param: OpenFxParam): ParamDeclaration[] => {
  const group = param.group.split('/').at(-1)
  // The name comes first, because the end is cut off when there is no space
  const label = group ? `${param.name} (${group})` : param.name
  const base = { paramName: param.id, label }

  switch (param.type) {
    case 'slider':
      return [{ ...base, method: param.integer ? 'number' : 'float', defaultValue: removeFloatError(param.default) }]
    case 'angle':
      return [{ ...base, method: 'float', defaultValue: removeFloatError(param.default) }]
    case 'checkbox':
      return [{ ...base, method: 'bool', defaultValue: param.default }]
    case 'popup': {
      const selection = createSelection(param.options)
      return [{ ...base, method: 'enum', defaultValue: selection[param.default], selection }]
    }
    case 'point':
    case 'point3':
      return param.default.map((defaultValue, index) => ({
        method: 'float',
        paramName: `${param.id}_${AXES[index]}`,
        label: `${label} ${AXES[index].toUpperCase()}`,
        defaultValue: removeFloatError(defaultValue),
      }))
    case 'color': {
      const [r, g, b, a] = param.default
      return [{ ...base, method: 'colorRgba', defaultValue: [...[r, g, b].map((value) => Math.round(value * 255)), a] }]
    }
    case 'text':
      return [{ ...base, method: 'string', defaultValue: param.default }]
    case 'layer':
    case 'hidden':
      return []
  }
}

/** Plugins often have values of single precision, such as 0.05000000074505806 for 0.05 */
const removeFloatError = (value: number) => Number(value.toPrecision(7))

/** Options are saved by their names, so make the same ones distinguishable */
const createSelection = (options: string[]) =>
  options.map((option, index) => (options.indexOf(option) === index ? option : `${option} (${index + 1})`))

/** Convert parameters of the engine into the form that `openfx-host` takes, in the order of the manifest */
export const createParamValues = (
  { params }: OpenFxManifest,
  given: Record<string, ParamValue>,
): { values: number[]; texts: string[] } => {
  const values: number[] = []
  const texts: string[] = []
  const getNumber = (name: string, defaultValue: number) => {
    const value = given[name]
    return typeof value === 'number' && Number.isFinite(value) ? value : defaultValue
  }

  for (const param of params) {
    const value = given[param.id]
    switch (param.type) {
      case 'slider': {
        // Plugins don't expect values out of the range that they declared
        const clamped = Math.min(param.max, Math.max(param.min, getNumber(param.id, param.default)))
        values.push(param.integer ? Math.round(clamped) : clamped)
        break
      }
      case 'angle':
        values.push(getNumber(param.id, param.default))
        break
      case 'checkbox':
        values.push(Number(typeof value === 'boolean' ? value : param.default))
        break
      case 'popup': {
        const index = createSelection(param.options).indexOf(String(value))
        values.push(index === -1 ? param.default : index)
        break
      }
      case 'point':
      case 'point3':
        values.push(...param.default.map((axis, index) => getNumber(`${param.id}_${AXES[index]}`, axis)))
        break
      case 'color':
        if (typeof value === 'object' && value?.type === 'rgba') {
          values.push(value.r / 255, value.g / 255, value.b / 255, value.a)
        } else values.push(...param.default)
        break
      case 'layer':
        // No layer
        values.push(-1)
        break
      case 'text':
        texts.push(typeof value === 'string' ? value : param.default)
        break
      case 'hidden':
        texts.push(param.default)
        break
    }
  }
  return { values, texts }
}
