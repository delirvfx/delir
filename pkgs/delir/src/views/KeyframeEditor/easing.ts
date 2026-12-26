import type * as Delir from '@delirvfx/core'

/** Control points of the curve between two keyframes: `[x1, y1, x2, y2]` */
export type CurvePoints = readonly [number, number, number, number]

type Eased = Pick<Delir.Entity.Keyframe, 'easeInParam' | 'easeOutParam'>

export const EASING_PRESETS = {
  linear: [0, 0, 1, 1],
  smooth: [0.65, 0, 0.35, 1],
  accelerate: [0.32, 0, 0.67, 0],
  decelerate: [0.33, 1, 0.68, 1],
  overshoot: [0.34, 1.56, 0.64, 1],
} as const satisfies Record<string, CurvePoints>

export type EasingPresetName = keyof typeof EASING_PRESETS

export const EASING_PRESET_NAMES = Object.keys(EASING_PRESETS) as EasingPresetName[]

export const getCurvePoints = (from: Eased, to: Eased): CurvePoints => [...from.easeOutParam, ...to.easeInParam]

/** Preset that the curve is made of, or null for a curve made by hand */
export const findEasingPreset = (points: CurvePoints): EasingPresetName | null =>
  EASING_PRESET_NAMES.find((name) =>
    EASING_PRESETS[name].every((value, index) => Math.abs(value - points[index]) < 0.005),
  ) ?? null
