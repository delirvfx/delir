import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./pkgs/delir/src', import.meta.url)) },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['pkgs/*/src/**/*.spec.{ts,tsx}', 'pkgs/*/index.spec.ts'],
  },
})
