import { type EncodingOption, exportMovie } from '@ragg/deream'
import { join } from 'pathe'
import { delir } from '@/domain/delir'
import { NotificationTimeouts } from '@/domain/Editor/models'
import { notify } from '@/domain/Editor/operations'
import { preferenceState } from '@/domain/Preference/preferenceState'
import { translate } from '@/locales'
import { loadPlugins as loadPluginPackages, loadPluginsIn, type PluginLoadFailure } from './FSPluginLoader'
import { openMovieFile } from './openMovieFile'
import { renderingState } from './renderingState'

const formatFailures = (failures: PluginLoadFailure[]) =>
  failures.map((failure) => [failure.package, ...failure.reason.map((reason) => `  - ${reason}`)].join('\n')).join('\n')

export const loadPlugins = async () => {
  const { builtinPlugins, appData } = native.app.paths
  const results = [await loadPluginsIn(builtinPlugins), await loadPluginsIn(join(appData, 'delir/plugins'))]
  const failed = results.flatMap((result) => result.failed)
  if (failed.length === 0) return

  notify({
    title: `Failed to load ${failed.length} plugins`,
    message: failed.map((failure) => failure.package).join(', '),
    level: 'error',
    detail: formatFailures(failed),
  })
}

let unsubscribePluginChanges = () => {}

/** Load the plugins being developed, and reload them on every change. Replaces the previous watch targets. */
export const watchDevelopmentPlugins = async () => {
  unsubscribePluginChanges()
  unsubscribePluginChanges = native.watcher.onDirectoriesChanged(reloadPlugins)

  const pluginDirs = [...preferenceState.develop.pluginDirs]
  await native.watcher.watchDirectories(pluginDirs)
  await reloadPlugins(pluginDirs)
}

const reloadPlugins = async (changedDirs: string[]) => {
  if (changedDirs.length === 0) return

  delir.preview.pause()
  const { loaded, failed } = await loadPluginPackages(changedDirs)

  if (failed.length > 0) {
    notify({
      level: 'error',
      title: 'Dev: Failed to reload plugins',
      detail: formatFailures(failed),
      timeout: NotificationTimeouts.error,
    })
  }
  if (loaded.length > 0) {
    notify({
      level: 'info',
      title: 'Dev: Plugins has been reloaded',
      detail: loaded.map((id) => `- ${id}`).join('\n'),
      timeout: NotificationTimeouts.verbose,
    })
  }
}

/** Export the active composition as a movie */
export const renderDestinate = async (destPath: string, encoding: EncodingOption) => {
  const { compositionId } = delir.preview.getState()
  if (!compositionId) return

  delir.preview.pause()
  renderingState.isInRendering = true
  const frames = delir.createMovieFrames(compositionId, {
    ignoreMissingEffect: preferenceState.renderer.ignoreMissingEffect,
    isTransparent: encoding.useAlpha,
  })
  try {
    await exportMovie({
      frames,
      encoding,
      destination: await openMovieFile(destPath),
      onProgress: (progress) => {
        renderingState.progress = progress
      },
    })
  } catch (e) {
    notify({
      level: 'error',
      title: translate('renderer.renderingFailed.title'),
      detail: e.message,
      timeout: NotificationTimeouts.userConfirmationNecessary,
    })
    renderingState.progress = null
  } finally {
    frames.destroy()
    renderingState.isInRendering = false
  }
}
