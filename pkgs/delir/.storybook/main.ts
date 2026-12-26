import { resolve } from 'node:path'
import type { StorybookConfig } from '@storybook/react-vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { mergeConfig } from 'vite'

const config: StorybookConfig = {
  core: { disableTelemetry: true },
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.stories.tsx'],
  viteFinal: (config) =>
    mergeConfig(config, {
      define: { __DEV__: 'true' },
      resolve: { alias: { '@': resolve(import.meta.dirname, '../src') } },
      plugins: [react(), tailwindcss()],
    }),
}

export default config
