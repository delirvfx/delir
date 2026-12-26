import { cp, glob, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { build } from 'esbuild'

const root = join(import.meta.dirname, '..')
// Delivered as static files of the app
const outRoot = join(root, 'pkgs/delir/public/plugins')

await rm(outRoot, { recursive: true, force: true })

const entries = await Array.fromAsync(glob('pkgs/{post-effect-plugins,contrib-posteffect}/*/index.ts', { cwd: root }))
const names = entries.map((entry) => basename(dirname(entry))).toSorted()

await Promise.all(
  entries.map(async (entry) => {
    const pluginDir = join(root, dirname(entry))
    const outDir = join(outRoot, basename(pluginDir))

    await build({
      entryPoints: [join(root, entry)],
      outfile: join(outDir, 'index.js'),
      bundle: true,
      format: 'cjs',
      target: 'es2024',
      external: ['@delirvfx/core2/plugin'],
    })
    await cp(join(pluginDir, 'package.json'), join(outDir, 'package.json'))
  }),
)

// The app can't list a directory over HTTP
await writeFile(join(outRoot, 'index.json'), JSON.stringify(names))

console.info(`Built ${entries.length} plugins`)
