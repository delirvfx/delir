import { GPUEffectBase, Type, Values } from '@delirvfx/core2/plugin'

/** Provides a color for expressions, without changing the picture */
export default class ColorSlider extends GPUEffectBase {
  public static provideParameters() {
    return Type.colorRgba('value', {
      label: 'Value',
      defaultValue: () => new Values.ColorRGBA(0, 0, 0, 255),
      animatable: true,
    })
  }
}
