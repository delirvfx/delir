import { execFile } from 'node:child_process'
import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'

const crateDir = join(import.meta.dirname, '../pkgs/openfx-host')

/** Build what runs OpenFX plugins. The app works also without it, so Rust is needed only for the plugins. */
export const buildOpenFxHost = async (outdir: string) => {
  // Pictures are returned as surfaces that exist only on macOS
  if (process.platform !== 'darwin') return

  const targetDir = join(crateDir, 'target')
  try {
    await promisify(execFile)(
      'cargo',
      ['build', '--release', '--locked', '-p', 'openfx-host', '-p', 'surface-addon', '--target-dir', targetDir],
      { cwd: crateDir },
    )
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    console.warn('OpenFX plugins will not be available, because Rust is not installed')
    return
  }

  const licenses = await Promise.all(
    ['LICENSE-ec-extension-ofx', 'LICENSE-openfx'].map((name) => readFile(join(crateDir, name), 'utf8')),
  )

  await Promise.all([
    // The licenses require their texts to be distributed with the executable
    writeFile(join(outdir, 'openfx-host.LICENSES.txt'), licenses.join('\n---\n\n')),
    copyFile(join(targetDir, 'release/openfx-host'), join(outdir, 'openfx-host')),
    copyFile(join(targetDir, 'release/libsurface_addon.dylib'), join(outdir, 'openfx-surface.node')),
  ])
}
