import { PluginRegistry } from '@delirvfx/core'
import type { DelirPluginPackageJson, PluginEntry } from '@delirvfx/core/src/PluginSupport/types'
import { join } from 'pathe'
import { executePluginScript } from './PluginScriptLoader'

export interface PluginLoadFailure {
  package: string
  reason: string[]
}

export interface PluginLoadResult {
  loaded: PluginEntry[]
  failed: PluginLoadFailure[]
}

/** Load every plugin placed directly under the directory */
export const loadPluginsIn = async (pluginsDir: string): Promise<PluginLoadResult> => {
  const entries = await native.fs.readDir(pluginsDir)
  return loadPlugins(entries.filter((entry) => entry.isDirectory).map((entry) => entry.path))
}

export const loadPlugins = async (packageDirs: string[]): Promise<PluginLoadResult> => {
  const loaded = new Map<string, PluginEntry>()
  const failed: PluginLoadFailure[] = []

  await Promise.all(
    packageDirs.map(async (dir) => {
      try {
        const entry = await loadPlugin(dir)
        const validity = PluginRegistry.validateEffectPluginPackageJSON(entry.packageJson)

        if (validity.hasError) {
          failed.push({ package: entry.id, reason: validity.reason.map(String) })
          return
        }

        if (loaded.has(entry.id)) throw new Error(`Duplicate plugin ${entry.id}`)

        loaded.set(entry.id, entry)
      } catch (e) {
        failed.push({ package: dir, reason: [`Error: ${e.message}`] })
      }
    }),
  )

  return { loaded: [...loaded.values()], failed }
}

const loadPlugin = async (packageRoot: string): Promise<PluginEntry> => {
  const packageJson: DelirPluginPackageJson = JSON.parse(
    await native.fs.readTextFile(join(packageRoot, 'package.json')),
  )
  const entryPath = join(packageRoot, packageJson.main ?? 'index.js')
  const exports = executePluginScript(await native.fs.readTextFile(entryPath), entryPath)

  return {
    id: packageJson.name,
    type: packageJson.delir.type,
    packageJson,
    class: exports.default ?? exports,
  }
}
