import { LINEAR_CURVE } from '@delirvfx/core2/document'
import { EASING_PRESET_NAMES, EASING_PRESETS, findEasingPreset } from './easing'

describe('easing', () => {
  it.each(EASING_PRESET_NAMES)('Should recognize the preset `%s`', (name) => {
    expect(findEasingPreset(EASING_PRESETS[name])).toBe(name)
  })

  it('Should regard new keyframes as linear', () => {
    expect(findEasingPreset(LINEAR_CURVE)).toBe('linear')
  })

  it('Should not name a curve made by hand', () => {
    expect(findEasingPreset({ type: 'bezier', points: [0.1, 0.4, 0.9, 0.2] })).toBeNull()
  })
})
