import bezierEasing from 'bezier-easing'
import type { Keyframe, KeyframeCurve, ParamValue, RGB, RGBA } from '../../document/schema'
import { neverCheck } from '../../helper/neverCheck'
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
  return interpolate(active.value, next.value, calcCurveRate(active.curve, progress))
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

/** How much the value changed at the progress of time. It can go out of 0 to 1. */
export const calcCurveRate = (curve: KeyframeCurve, progress: number): number => {
  switch (curve.type) {
    case 'bezier':
      return bezierEasing(...curve.points)(progress)
    case 'hold':
      return 0
    case 'bounce':
      return calcBounce(progress)
    default:
      return neverCheck(curve)
  }
}

/** Parabolas getting lower, joined where they touch 1 */
const calcBounce = (progress: number): number => {
  const GRAVITY = 7.5625
  const bounces = [
    { until: 1 / 2.75, center: 0, height: 0 },
    { until: 2 / 2.75, center: 1.5 / 2.75, height: 0.75 },
    { until: 2.5 / 2.75, center: 2.25 / 2.75, height: 0.9375 },
    { until: Number.POSITIVE_INFINITY, center: 2.625 / 2.75, height: 0.984375 },
  ]
  const { center, height } = bounces.find(({ until }) => progress < until)!
  return GRAVITY * (progress - center) ** 2 + height
}

type Interpolator = (from: any, to: any, rate: number) => ParamValue

const mix = (from: number, to: number, rate: number) => from + (to - from) * rate

/** Curves can go beyond the values, but colors can't */
const mixChannel = (from: number, to: number, rate: number) => Math.max(0, Math.min(mix(from, to, rate), 255))

const mixRgb = (from: RGB | RGBA, to: RGB | RGBA, rate: number) => ({
  r: mixChannel(from.r, to.r, rate),
  g: mixChannel(from.g, to.g, rate),
  b: mixChannel(from.b, to.b, rate),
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
        a: Math.max(0, mix(getAlpha(from), getAlpha(to), rate)),
      })
    default:
      return null
  }
}
