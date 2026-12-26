import { cp, glob, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { build } from 'vite'

const root = join(import.meta.dirname, '..')
const outRoot = join(root, 'pkgs/delir/out/plugins')

await rm(outRoot, { recursive: true, force: true })

const entries = await Array.fromAsync(glob('pkgs/{post-effect-plugins,contrib-posteffect}/*/index.ts', { cwd: root }))

await Promise.all(
  entries.map(async (entry) => {
    const pluginDir = join(root, dirname(entry))
    const outDir = join(outRoot, dirname(entry).split(/[\\/]/).at(-1)!)

    await build({
      root: pluginDir,
      configFile: false,
      logLevel: 'warn',
      build: {
        outDir,
        emptyOutDir: true,
        lib: { entry: 'index.ts', formats: ['cjs'], fileName: () => 'index.js' },
        rolldownOptions: { external: ['@delirvfx/core2/plugin'], output: { exports: 'named' } },
      },
    })
    await cp(join(pluginDir, 'package.json'), join(outDir, 'package.json'))
  }),
)

console.info(`Built ${entries.length} plugins`)
