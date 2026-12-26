import { type EncodingOption, exportMovie } from '@ragg/deream'
import { delir } from '@/domain/delir'
import { NotificationTimeouts } from '@/domain/Editor/models'
import { notify } from '@/domain/Editor/operations'
import { preferenceState } from '@/domain/Preference/preferenceState'
import { fileSystem } from '@/infra/fileSystem'
import { listUserPlugins, watchPluginDirectories } from '@/infra/pluginDirectory'
import { isElectron } from '@/infra/runtime'
import { translate } from '@/locales'
import {
  loadBuiltinPlugins,
  loadOpenFxPlugins,
  loadPlugins as loadPluginPackages,
  type PluginLoadFailure,
} from './pluginLoader'
import { renderingState } from './renderingState'

const formatFailures = (failures: PluginLoadFailure[]) =>
  failures.map((failure) => [failure.package, ...failure.reason.map((reason) => `  - ${reason}`)].join('\n')).join('\n')

export const loadPlugins = async () => {
  const results = [await loadBuiltinPlugins(), await loadOpenFxPlugins()]
  if (isElectron) results.push(await loadPluginPackages(await listUserPlugins()))
  const failed = results.flatMap((result) => result.failed)
  if (failed.length === 0) return

  notify({
    title: `Failed to load ${failed.length} plugins`,
    message: failed.map((failure) => failure.package).join(', '),
    level: 'error',
    detail: formatFailures(failed),
  })
}

/** Load the plugins being developed, and reload them on every change. Replaces the previous watch targets. */
export const watchDevelopmentPlugins = async () => {
  if (!isElectron) return

  const pluginDirs = [...preferenceState.develop.pluginDirs]
  await watchPluginDirectories(pluginDirs, reloadPlugins)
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
    // Movies must not lack effects without being noticed
    skipFailedExternalEffect: false,
    isTransparent: encoding.useAlpha,
  })
  try {
    await exportMovie({
      frames,
      encoding,
      destination: await fileSystem.openWritable(destPath),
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
