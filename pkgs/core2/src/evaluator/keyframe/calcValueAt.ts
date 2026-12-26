import bezierEasing from 'bezier-easing'
import type { Keyframe, ParamValue, RGB, RGBA } from '../../document/schema'
import type { AnyParameterTypeDescriptor } from '../../params/TypeDescriptor'
import { getDefaultValue } from '../../params/values'

/** Calculate the value of a parameter at a frame from its keyframes in order of time */
export const calcValueAt = (
  descriptor: AnyParameterTypeDescriptor,
  track: readonly Keyframe[],
  frameOnClip: number,
): ParamValue => {
  if (track.length === 0) return getDefaultValue(descriptor)

  const index = findActiveIndex(track, frameOnClip)
  const active = track[Math.max(index, 0)]
  const next = track.at(index + 1)
  if (index === -1 || !next) return active.value

  const interpolate = getInterpolator(descriptor.type)
  if (!interpolate) return active.value

  const progress = (frameOnClip - active.frameOnClip) / (next.frameOnClip - active.frameOnClip)
  const ease = bezierEasing(...active.easeOutParam, ...next.easeInParam)
  return interpolate(active.value, next.value, ease(progress))
}

/** Index of the last keyframe at or before the frame, or -1 before the first one */
const findActiveIndex = (track: readonly Keyframe[], frame: number) => {
  let low = 0
  let high = track.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (track[middle].frameOnClip <= frame) low = middle + 1
    else high = middle
  }
  return low - 1
}

type Interpolator = (from: any, to: any, rate: number) => ParamValue

const mix = (from: number, to: number, rate: number) => from + (to - from) * rate

const mixRgb = (from: RGB | RGBA, to: RGB | RGBA, rate: number) => ({
  r: mix(from.r, to.r, rate),
  g: mix(from.g, to.g, rate),
  b: mix(from.b, to.b, rate),
})

const getAlpha = (color: RGB | RGBA) => ('a' in color ? color.a : 1)

/** Values of the other types stay the same until the next keyframe */
const getInterpolator = (type: AnyParameterTypeDescriptor['type']): Interpolator | null => {
  switch (type) {
    case 'NUMBER':
      return (from, to, rate) => Math.round(mix(from, to, rate))
    case 'FLOAT':
      return mix
    case 'COLOR_RGB':
      return (from, to, rate) => ({ type: 'rgb', ...mixRgb(from, to, rate) })
    case 'COLOR_RGBA':
      return (from, to, rate) => ({
        type: 'rgba',
        ...mixRgb(from, to, rate),
        a: mix(getAlpha(from), getAlpha(to), rate),
      })
    default:
      return null
  }
}
