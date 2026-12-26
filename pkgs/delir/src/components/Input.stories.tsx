import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Input } from './Input'

export default {
  title: 'Components/Input',
  component: Input,
  args: { placeholder: 'Hold in place' },
} satisfies Meta<typeof Input>

type Story = StoryObj<typeof Input>

export const Normal: Story = {}
export const Small: Story = { args: { $size: 'sm' } }
export const WithUnit: Story = { args: { type: 'number', unit: 'fps' } }
