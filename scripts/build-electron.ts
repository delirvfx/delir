import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'esbuild'
import { buildOpenFxHost } from './build-openfx.ts'

const packageDir = join(import.meta.dirname, '../pkgs/delir')
const outdir = join(packageDir, 'dist-electron')

await rm(outdir, { recursive: true, force: true })

const options = { bundle: true, platform: 'node', target: 'node24', outdir, sourcemap: true } as const

await Promise.all([
  build({
    ...options,
    entryPoints: [join(packageDir, 'electron/main.ts')],
    format: 'esm',
    // Installed with the app
    packages: 'external',
  }),
  build({
    ...options,
    entryPoints: [join(packageDir, 'electron/preload.ts')],
    // A sandboxed preload script can only be CommonJS
    format: 'cjs',
    outExtension: { '.js': '.cjs' },
    external: ['electron'],
  }),
])
await buildOpenFxHost(outdir)
