import { GPUEffectBase, Type } from '@delirvfx/core2/plugin'

/** Provides a number for expressions, without changing the picture */
export default class NumericSlider extends GPUEffectBase {
  public static provideParameters() {
    return Type.float('value', { label: 'Value', defaultValue: () => 0, animatable: true })
  }
}
