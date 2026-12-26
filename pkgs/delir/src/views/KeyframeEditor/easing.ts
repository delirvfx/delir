import type { KeyframeCurve } from '@delirvfx/core2/document'

export const EASING_PRESETS = {
  linear: { type: 'bezier', points: [0, 0, 1, 1] },
  smooth: { type: 'bezier', points: [0.65, 0, 0.35, 1] },
  accelerate: { type: 'bezier', points: [0.32, 0, 0.67, 0] },
  decelerate: { type: 'bezier', points: [0.33, 1, 0.68, 1] },
  overshoot: { type: 'bezier', points: [0.34, 1.56, 0.64, 1] },
  bounce: { type: 'bounce' },
  hold: { type: 'hold' },
} satisfies Record<string, KeyframeCurve>

export type EasingPresetName = keyof typeof EASING_PRESETS

export const EASING_PRESET_NAMES = Object.keys(EASING_PRESETS) as EasingPresetName[]

/** Preset that the curve is the same as, or null for a curve made by hand */
export const findEasingPreset = (curve: KeyframeCurve): EasingPresetName | null =>
  EASING_PRESET_NAMES.find((name) => isSameCurve(EASING_PRESETS[name], curve)) ?? null

const isSameCurve = (a: KeyframeCurve, b: KeyframeCurve) => {
  if (a.type !== 'bezier' || b.type !== 'bezier') return a.type === b.type
  return a.points.every((value, index) => Math.abs(value - b.points[index]) < 0.005)
}
