import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Button } from './Button'

export default {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Hello!' },
} satisfies Meta<typeof Button>

type Story = StoryObj<typeof Button>

export const Default: Story = {}
export const Secondary: Story = { args: { $variant: 'secondary' } }
