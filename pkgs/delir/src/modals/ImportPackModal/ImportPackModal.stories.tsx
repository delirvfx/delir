import type { Meta, StoryObj } from '@storybook/react-vite'
import { ImportPackModal } from './ImportPackModal'

export default {
  title: 'Modals/ImportPackModal',
  component: ImportPackModal,
  args: { onClose: () => {} },
} satisfies Meta<typeof ImportPackModal>

export const Normal: StoryObj<typeof ImportPackModal> = {}
