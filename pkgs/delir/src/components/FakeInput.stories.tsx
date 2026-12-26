import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { FakeInput } from './FakeInput'

export default {
  title: 'Components/FakeInput',
  component: FakeInput,
  render: (args) => {
    const [value, setValue] = useState(args.value ?? undefined)
    return <FakeInput {...args} value={value} onChange={setValue} />
  },
} satisfies Meta<typeof FakeInput>

type Story = StoryObj<typeof FakeInput>

export const Text: Story = { args: { value: 'aaa' } }
export const Numeric: Story = { args: { type: 'number', value: '100' } }
export const Disabled: Story = { args: { type: 'number', value: '100', disabled: true } }
