import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { FormSection } from './FormSection'
import { Input } from './Input'

export default {
  title: 'Components/FormSection',
  component: FormSection,
  args: { label: 'Section name', children: <Input /> },
} satisfies Meta<typeof FormSection>

type Story = StoryObj<typeof FormSection>

export const Normal: Story = {}
export const WithError: Story = { args: { error: 'You fires error' } }
