import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

export default defineConfig(({ command }) => ({
  main: {
    build: {
      outDir: 'out/main',
      lib: { entry: resolve(import.meta.dirname, 'electron/main.ts') },
    },
  },
  preload: {
    build: {
      outDir: 'out/preload',
      // A sandboxed preload script can only be CommonJS
      lib: {
        entry: resolve(import.meta.dirname, 'electron/preload.ts'),
        formats: ['cjs'],
        fileName: () => 'preload.cjs',
      },
    },
  },
  renderer: {
    root: 'src',
    define: { __DEV__: JSON.stringify(command === 'serve') },
    resolve: { alias: { '@': resolve(import.meta.dirname, 'src') } },
    build: {
      outDir: 'out/renderer',
      rolldownOptions: { input: resolve(import.meta.dirname, 'src/index.html') },
    },
    plugins: [react(), tailwindcss()],
    // Workers of core2 are modules that import each other
    worker: { format: 'es' },
  },
}))
