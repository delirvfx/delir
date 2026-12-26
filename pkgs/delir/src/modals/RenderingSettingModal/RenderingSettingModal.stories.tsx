import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { RenderingSettingModal } from './RenderingSettingModal'

export default {
  title: 'Modals/RenderingSettingModal',
  component: RenderingSettingModal,
  args: { onClose: () => {} },
} satisfies Meta<typeof RenderingSettingModal>

export const Normal: StoryObj<typeof RenderingSettingModal> = {}
