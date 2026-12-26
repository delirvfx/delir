import { operation } from '@fleur/fleur'
import { type EncodingOption, exportMovie } from '@ragg/deream'
import { join } from 'pathe'

import { NotificationTimeouts } from '@/domain/Editor/models'
import { getActiveComp } from '@/domain/Editor/selectors'
import { getAllPreferences, getDevPluginDirs } from '@/domain/Preference/selectors'
import { getProject } from '@/domain/Project/selectors'
import { resolveAssetUrl } from '@/utils/assetUrl'
import { keepAliveOperation } from '@/utils/keepAliveOperation'
import { translate } from '@/locales'
import EditorStore from '../Editor/EditorStore'
import * as EditorOps from '../Editor/operations'
import { RendererActions } from './actions'
import { loadPlugins as loadPluginPackages, loadPluginsIn, type PluginLoadFailure } from './FSPluginLoader'
import { openMovieFile } from './openMovieFile'
import RendererStore from './RendererStore'

const formatFailures = (failures: PluginLoadFailure[]) =>
  failures.map((failure) => [failure.package, ...failure.reason.map((reason) => `  - ${reason}`)].join('\n')).join('\n')

export const loadPlugins = operation(async (context) => {
  const { builtinPlugins, appData } = native.app.paths
  const results = await Promise.all([loadPluginsIn(builtinPlugins), loadPluginsIn(join(appData, 'delir/plugins'))])
  const failed = results.flatMap((result) => result.failed)

  if (failed.length > 0) {
    await context.executeOperation(EditorOps.notify, {
      title: `Failed to load ${failed.length} plugins`,
      message: failed.map((failure) => failure.package).join(', '),
      level: 'error',
      detail: formatFailures(failed),
    })
  }

  context.dispatch(RendererActions.registerPlugins, { plugins: results.flatMap((result) => result.loaded) })
})

export const watchDevelopmentPlugins = keepAliveOperation(async ({ getStore, dispatch, executeOperation }) => {
  const devPluginDirs = getDevPluginDirs(getStore)

  const reloadPlugins = async (changedDirs: string[]) => {
    if (changedDirs.length === 0) return

    const { loaded, failed } = await loadPluginPackages(changedDirs)
    const ids = loaded.map((entry) => entry.id)

    await executeOperation(stopPreview)
    dispatch(RendererActions.unregisterPlugins, { ids })
    dispatch(RendererActions.registerPlugins, { plugins: loaded })
    dispatch(RendererActions.clearCache, {})

    if (failed.length > 0) {
      await executeOperation(EditorOps.notify, {
        level: 'error',
        title: 'Dev: Failed to reload plugins',
        detail: formatFailures(failed),
        timeout: NotificationTimeouts.error,
      })
    }

    if (loaded.length > 0) {
      await executeOperation(EditorOps.notify, {
        level: 'info',
        title: 'Dev: Plugins has been reloaded',
        detail: ids.map((id) => `- ${id}`).join('\n'),
        timeout: NotificationTimeouts.verbose,
      })
    }
  }

  const unsubscribe = native.watcher.onDirectoriesChanged(reloadPlugins)
  await native.watcher.watchDirectories(devPluginDirs)
  void reloadPlugins(devPluginDirs)

  return () => {
    unsubscribe()
    void native.watcher.watchDirectories([])
  }
})

export const setPreviewCanvas = operation((context, arg: { canvas: HTMLCanvasElement }) => {
  context.dispatch(RendererActions.setPreviewCanvas, arg)
})

export const startPreview = operation(
  (context, { compositionId, beginFrame }: { compositionId: string; beginFrame?: number }) => {
    beginFrame = beginFrame != null ? beginFrame : context.getStore(EditorStore).currentPointFrame
    const preference = getAllPreferences(context.getStore)

    context.dispatch(RendererActions.startPreview, {
      compositionId,
      beginFrame,
      ignoreMissingEffect: preference.renderer.ignoreMissingEffect,
    })
  },
)

export const stopPreview = operation((context) => {
  context.dispatch(RendererActions.stopPreview, {})
})

export const renderDestinate = operation(
  async (
    context,
    {
      compositionId,
      destPath,
      encodingOption,
    }: {
      compositionId: string
      destPath: string
      encodingOption: EncodingOption
    },
  ) => {
    const project = getProject(context.getStore)
    const composition = getActiveComp(context.getStore)
    const preference = getAllPreferences(context.getStore)
    const { pluginRegistry } = context.getStore(RendererStore)

    if (!project || !composition) return

    context.dispatch(RendererActions.setInRenderingStatus, { isInRendering: true })

    try {
      await exportMovie({
        project,
        rootCompId: composition.id,
        encoding: encodingOption,
        destination: await openMovieFile(destPath),
        pluginRegistry,
        ignoreMissingEffect: preference.renderer.ignoreMissingEffect,
        assetUrlResolver: resolveAssetUrl,
        onProgress: (progress) => {
          context.dispatch(RendererActions.setRenderingProgress, { progress })
        },
      })
    } catch (e) {
      await context.executeOperation(EditorOps.notify, {
        level: 'error',
        title: translate(context.getStore, 'renderer.renderingFailed.title'),
        detail: e.message,
        timeout: NotificationTimeouts.userConfirmationNecessary,
      })

      context.dispatch(RendererActions.setRenderingProgress, { progress: null })
    } finally {
      context.dispatch(RendererActions.setInRenderingStatus, { isInRendering: false })
    }
  },
)
