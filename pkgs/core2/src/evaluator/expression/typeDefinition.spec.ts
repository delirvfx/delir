import Type from '../../params/TypeDescriptor'
import { createExpressionTypeDefinition } from './typeDefinition'

describe('createExpressionTypeDefinition', () => {
  const params = Type.float('x', { label: 'X */' }).enum('align', { label: 'Align', selection: ['left', 'right'] })
  const colors = Type.colorRgb('main-color', { label: 'Color' })

  it('Should have types of the parameters, effects and the current value', () => {
    const definition = createExpressionTypeDefinition({
      clipParams: params.properties,
      effectParams: { "My 'effect'": colors.properties },
      target: colors.properties[0],
    })
    expect(definition).toContain(`interface ClipParams {
  /** X  */
  readonly "x": number
  /** Align */
  readonly "align": "left" | "right" | null
}`)
    expect(definition).toContain(`interface EffectParams {
  "My 'effect'": {
  /** Color */
  readonly "main-color": ColorRGB
}
}`)
    expect(definition).toContain('declare const currentValue: ColorRGB')
  })

  it('Should not have `currentValue` in scripts', () => {
    const definition = createExpressionTypeDefinition({ clipParams: [], effectParams: {}, target: null })
    expect(definition).not.toContain('currentValue')
  })
})
