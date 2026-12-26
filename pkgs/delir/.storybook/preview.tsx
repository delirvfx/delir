// Must be the first, because modules read `window.native` when they are evaluated
import './mockNative'
import '../src/assets/styles/app.css'
import Fleur from '@fleur/fleur'
import { FleurContext } from '@fleur/react'
import type { Preview } from '@storybook/react-vite'
import { LiquidGlassFilter } from '../src/components/LiquidGlassFilter'
import PreferenceStore from '../src/domain/Preference/PreferenceStore'

const context = new Fleur({ stores: [PreferenceStore] }).createContext()

const preview: Preview = {
  decorators: [
    (Story) => (
      <FleurContext value={context}>
        <LiquidGlassFilter />
        <Story />
      </FleurContext>
    ),
  ],
}

export default preview
