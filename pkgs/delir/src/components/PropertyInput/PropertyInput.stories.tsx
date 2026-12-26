import type { RGB, RGBA } from '@delirvfx/core2/document'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { ColorTypeInput } from './Inputs/ColorTypeInput'
import { NumberTypeInput } from './Inputs/NumberTypeInput'
import { StringTypeInput } from './Inputs/StringTypeInput'

export default { title: 'Components/PropertyInput' } satisfies Meta

export const Color: StoryObj<{ alpha: boolean }> = {
  args: { alpha: false },
  render: ({ alpha }) => {
    const [value, setValue] = useState<RGB | RGBA>({ type: 'rgb', r: 123, g: 20, b: 234 })
    return <ColorTypeInput alpha={alpha} value={value} onChange={setValue} />
  },
}

export const Numeric: StoryObj<{ float: boolean }> = {
  args: { float: false },
  render: ({ float }) => {
    const [value, setValue] = useState(100)
    return <NumberTypeInput float={float} value={value} onChange={setValue} />
  },
}

export const Text: StoryObj = {
  render: () => {
    const [value, setValue] = useState('Lorem ipsum')
    return <StringTypeInput value={value} onChange={setValue} />
  },
}
