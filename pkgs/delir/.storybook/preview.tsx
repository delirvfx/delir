import '../src/assets/styles/app.css'
import type { Preview } from '@storybook/nextjs-vite'
import { LiquidGlassFilter } from '../src/components/LiquidGlassFilter'

const preview: Preview = {
  decorators: [
    (Story) => (
      <>
        <LiquidGlassFilter />
        <Story />
      </>
    ),
  ],
}

export default preview
