import type { AnyParameterTypeDescriptor } from '@delirvfx/core2/params'
import type { ParameterTarget } from '@/domain/Editor/types'
import { getParameters } from '@/domain/Project/operations'

export interface ParamEntry {
  target: ParameterTarget
  descriptor: AnyParameterTypeDescriptor
}

/** Returns nothing when the plugin of the effect is missing */
export const listParams = (type: ParameterTarget['type'], entityId: string): ParamEntry[] =>
  getParameters(type, entityId).map((descriptor) => ({
    target: { type, entityId, paramName: descriptor.paramName },
    descriptor,
  }))

export const findParam = (target: ParameterTarget | null): ParamEntry | null =>
  (target && listParams(target.type, target.entityId).find((param) => isSameParam(param.target, target))) ?? null

export const isSameParam = (a: ParameterTarget | null, b: ParameterTarget | null) =>
  a != null && b != null && a.type === b.type && a.entityId === b.entityId && a.paramName === b.paramName

/** Whether values between keyframes follow the curve, instead of switching at keyframes */
export const isInterpolated = ({ type }: AnyParameterTypeDescriptor) =>
  type === 'NUMBER' || type === 'FLOAT' || type === 'COLOR_RGB' || type === 'COLOR_RGBA'
