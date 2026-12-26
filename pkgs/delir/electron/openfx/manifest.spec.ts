import { PluginRegistry } from '../../../core2/src/plugin/PluginRegistry'
import { createParamValues, createPluginSource, type OpenFxManifest } from './manifest'

const manifest: OpenFxManifest = {
  id: 'com.example.test',
  name: 'Test',
  version: '1.0',
  params: [
    {
      id: 'amount',
      name: 'Amount',
      group: 'Noise/Detail',
      type: 'slider',
      default: 0.5,
      min: 0,
      max: 1,
      integer: false,
    },
    { id: 'count', name: 'Count', group: '', type: 'slider', default: 2, min: 0, max: 9, integer: true },
    { id: 'angle', name: 'Angle', group: '', type: 'angle', default: 45 },
    { id: 'enabled', name: 'Enabled', group: '', type: 'checkbox', default: true },
    { id: 'mode', name: 'Mode', group: '', type: 'popup', default: 1, options: ['A', 'B', 'A'] },
    { id: 'center', name: 'Center', group: '', type: 'point', default: [0.5, 0.25] },
    { id: 'color', name: 'Color', group: '', type: 'color', default: [1, 0.5, 0, 1] },
    { id: 'matte', name: 'Matte', group: '', type: 'layer' },
    { id: 'title', name: 'Title', group: '', type: 'text', default: 'hello' },
    { id: 'state', name: 'State', group: '', type: 'hidden', default: 'opaque' },
  ],
}

const defaults = { values: [0.5, 2, 45, 1, 1, 0.5, 0.25, 1, 0.5, 0, 1, -1], texts: ['hello', 'opaque'] }

describe('OpenFX manifest', () => {
  it('provides the parameters to the engine', () => {
    const plugins = new PluginRegistry()
    plugins.register(createPluginSource(manifest))
    const plugin = plugins.get('openfx:com.example.test')!

    expect(plugin).toMatchObject({ name: 'Test', runtime: 'external' })
    expect(plugin.parameters.map(({ type, paramName, label }) => [type, paramName, label])).toEqual([
      ['FLOAT', 'amount', 'Amount (Detail)'],
      ['NUMBER', 'count', 'Count'],
      ['FLOAT', 'angle', 'Angle'],
      ['BOOL', 'enabled', 'Enabled'],
      ['ENUM', 'mode', 'Mode'],
      ['FLOAT', 'center_x', 'Center X'],
      ['FLOAT', 'center_y', 'Center Y'],
      ['COLOR_RGBA', 'color', 'Color'],
      ['STRING', 'title', 'Title'],
    ])
  })

  it('shows values of single precision without their errors', () => {
    const plugins = new PluginRegistry()
    const [amount] = manifest.params
    plugins.register(
      createPluginSource({ ...manifest, params: [{ ...amount, default: Math.fround(0.05) } as typeof amount] }),
    )
    expect(plugins.get('openfx:com.example.test')!.parameters[0].defaultValue()).toBe(0.05)
  })

  it('fills missing values with the defaults', () => {
    expect(createParamValues(manifest, {})).toEqual(defaults)
  })

  it('converts values into the ones of OpenFX', () => {
    const { values, texts } = createParamValues(manifest, {
      amount: 3,
      count: 4.6,
      enabled: false,
      mode: 'A (3)',
      center_y: 1,
      color: { type: 'rgba', r: 0, g: 255, b: 51, a: 0.5 },
      title: 'bye',
    })
    expect(values).toEqual([1, 5, 45, 0, 2, 0.5, 1, 0, 1, 0.2, 0.5, -1])
    expect(texts).toEqual(['bye', 'opaque'])
  })
})
