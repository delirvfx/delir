import { resolve } from 'node:path'
import type { NextConfig } from 'next'

export default {
  // The same files are served by the main process of Electron and by web servers
  output: 'export',
  images: { unoptimized: true },
  // Checked by `pnpm typecheck` for the whole repository
  typescript: { ignoreBuildErrors: true },
  transpilePackages: ['@delirvfx/core2', '@delirvfx/core-ui', '@ragg/deream'],
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: { root: resolve(import.meta.dirname, '../..') },
} satisfies NextConfig
