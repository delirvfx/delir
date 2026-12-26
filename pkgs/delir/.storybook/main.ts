import type { StorybookConfig } from '@storybook/nextjs-vite'

const config: StorybookConfig = {
  core: { disableTelemetry: true },
  framework: '@storybook/nextjs-vite',
  stories: ['../src/**/*.stories.tsx'],
}

export default config
