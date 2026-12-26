import { join } from 'pathe'

/** Plugins installed or being developed by the user. Available only on Electron. */

const getUserPluginsDirectory = () => join(native.app.paths.appData, 'delir/plugins')

export const openUserPluginsDirectory = () => native.shell.openPath(getUserPluginsDirectory())

/** Directories of the installed plugins */
export const listUserPlugins = async (): Promise<string[]> => {
  const entries = await native.fs.readDir(getUserPluginsDirectory())
  return entries.filter((entry) => entry.isDirectory).map((entry) => entry.path)
}

export const pickPluginDirectories = (): Promise<string[]> =>
  native.dialog.showOpenDialog({ properties: ['openDirectory', 'multiSelections'] })

let unsubscribe = () => {}

/** Get notified with the changed directories. Replaces the previous watch targets. */
export const watchPluginDirectories = async (dirs: string[], onChange: (dirs: string[]) => void) => {
  unsubscribe()
  unsubscribe = native.watcher.onDirectoriesChanged(onChange)
  await native.watcher.watchDirectories(dirs)
}
