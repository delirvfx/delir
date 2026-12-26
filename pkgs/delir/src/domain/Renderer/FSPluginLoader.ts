import { PluginLoadFailException, type PluginPackageJson } from '@delirvfx/core2'
import { join } from 'pathe'
import { delir } from '@/domain/delir'

export interface PluginLoadFailure {
  package: string
  reason: string[]
}

export interface PluginLoadResult {
  /** IDs of plugins */
  loaded: string[]
  failed: PluginLoadFailure[]
}

/** Load every plugin placed directly under the directory */
export const loadPluginsIn = async (pluginsDir: string): Promise<PluginLoadResult> => {
  const entries = await native.fs.readDir(pluginsDir)
  return loadPlugins(entries.filter((entry) => entry.isDirectory).map((entry) => entry.path))
}

/** Load plugins, or replace the ones that are already loaded */
export const loadPlugins = async (packageDirs: string[]): Promise<PluginLoadResult> => {
  const loaded = new Set<string>()
  const failed: PluginLoadFailure[] = []

  await Promise.all(
    packageDirs.map(async (dir) => {
      try {
        const packageJson: PluginPackageJson = JSON.parse(await native.fs.readTextFile(join(dir, 'package.json')))
        const filename = join(dir, packageJson.main ?? 'index.js')
        const script = await native.fs.readTextFile(filename)
        if (loaded.has(packageJson.name)) throw new Error(`Duplicate plugin ${packageJson.name}`)

        delir.registerPlugin({ packageJson, script, filename })
        loaded.add(packageJson.name)
      } catch (e) {
        const detail = e instanceof PluginLoadFailException ? e.detail.reason : []
        failed.push({ package: dir, reason: [`Error: ${e.message}`, ...detail] })
      }
    }),
  )

  return { loaded: [...loaded], failed }
}
