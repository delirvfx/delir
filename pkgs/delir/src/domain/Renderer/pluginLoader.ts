import { PluginLoadFailException } from '@delirvfx/core2/exceptions'
import type { PluginPackageJson } from '@delirvfx/core2/plugin'
import { join } from 'pathe'
import { delir } from '@/domain/delir'
import { fileSystem } from '@/infra/fileSystem'

export interface PluginLoadFailure {
  package: string
  reason: string[]
}

export interface PluginLoadResult {
  /** IDs of plugins */
  loaded: string[]
  failed: PluginLoadFailure[]
}

const fetchText = async (url: string) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return response.text()
}

/** Load the plugins delivered with the app */
export const loadBuiltinPlugins = async (): Promise<PluginLoadResult> => {
  const names: string[] = JSON.parse(await fetchText('/plugins/index.json'))
  return loadPlugins(
    names.map((name) => `/plugins/${name}`),
    fetchText,
  )
}

/** Load plugins, or replace the ones that are already loaded */
export const loadPlugins = async (
  packageDirs: string[],
  readTextFile = fileSystem.readTextFile,
): Promise<PluginLoadResult> => {
  const loaded = new Set<string>()
  const failed: PluginLoadFailure[] = []

  await Promise.all(
    packageDirs.map(async (dir) => {
      try {
        const packageJson: PluginPackageJson = JSON.parse(await readTextFile(join(dir, 'package.json')))
        const filename = join(dir, packageJson.main ?? 'index.js')
        const script = await readTextFile(filename)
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
