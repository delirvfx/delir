// Must be the first, because modules read `window.native` when they are evaluated
import './mockNative'
import '../src/assets/styles/app.css'
import type { Preview } from '@storybook/react-vite'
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
