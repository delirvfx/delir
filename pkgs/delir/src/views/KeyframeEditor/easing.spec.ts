import { mockKeyframe } from '@delirvfx/core-test-helper'
import { EASING_PRESET_NAMES, EASING_PRESETS, findEasingPreset, getCurvePoints } from './easing'

describe('easing', () => {
  it.each(EASING_PRESET_NAMES)('Should recognize the preset `%s` from saved keyframes', (name) => {
    const [x1, y1, x2, y2] = EASING_PRESETS[name]
    const from = mockKeyframe({ easeOutParam: [x1, y1] })
    const to = mockKeyframe({ easeInParam: [x2, y2] })
    expect(findEasingPreset(getCurvePoints(from, to))).toBe(name)
  })

  it('Should regard new keyframes as linear', () => {
    expect(findEasingPreset(getCurvePoints(mockKeyframe(), mockKeyframe()))).toBe('linear')
  })

  it('Should not name a curve made by hand', () => {
    expect(findEasingPreset([0.1, 0.4, 0.9, 0.2])).toBeNull()
  })
})
