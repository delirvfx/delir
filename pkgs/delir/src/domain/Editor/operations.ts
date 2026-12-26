import * as Delir from '@delirvfx/core'
import { operation } from '@fleur/fleur'
import { decode, encode } from '@msgpack/msgpack'
import _ from 'lodash'
import cloneDeep from 'lodash/cloneDeep'
import path from 'pathe'
import { v4 as uuid } from 'uuid'
import type { SpreadType } from '../../utils/Spread'

import { HistoryGroup } from '@/domain/History/HistoryGroup'
import type { Command } from '@/domain/History/HistoryStore'
import { ProjectActions } from '@/domain/Project/actions'
import { AddClipCommand } from '@/domain/Project/Commands/AddClipCommand'
import * as HistoryOps from '../History/operations'
import { migrateProject } from '../Project/models'
import * as ProjectOps from '../Project/operations'
import { getProject } from '../Project/selectors'
import RendererStore from '../Renderer/RendererStore'
import { EditorActions } from './actions'
import EditorStore from './EditorStore'
import { NotificationTimeouts } from './models'
import t from './operations.i18n'
import { getActiveComp, getClipboardEntry, getCurrentPreviewFrame, getSelectedClipIds } from './selectors'
import type { ClipboardEntryClip, ParameterTarget } from './types'

export type DragEntity =
  | { type: 'asset'; asset: Delir.Entity.Asset }
  | { type: 'clip'; baseClipId: string }
  | { type: 'clip-resizing'; clip: SpreadType<Delir.Entity.Clip> }

type ProjectPackAssetMap = Record<string, { fileName: string; tmpName: string }>

//
// App services
//

export const openPluginDirectory = operation((context) => {
  void native.shell.openPath(path.join(native.app.paths.appData, 'delir/plugins'))
})

export const setActiveProject = operation(
  async (context, payload: { project: Delir.Entity.Project; path?: string | null }) => {
    const { project: activeProject } = context.getStore(EditorStore).getState()
    const projectChanged = payload.project !== activeProject

    if (!activeProject || projectChanged) {
      context.dispatch(EditorActions.clearActiveProject, {})
    }

    context.dispatch(EditorActions.setActiveProject, {
      project: payload.project,
      path: payload.path,
    })

    if (projectChanged) {
      await context.executeOperation(HistoryOps.clearHistory)
    }
  },
)

export const setDragEntity = operation((context, arg: { entity: DragEntity }) => {
  context.dispatch(EditorActions.setDragEntity, arg.entity)
})

export const clearDragEntity = operation((context) => {
  context.dispatch(EditorActions.clearDragEntity, {})
})

export const notify = operation(
  (
    context,
    arg: {
      id?: string
      message?: string
      title?: string
      level: 'info' | 'error'
      timeout?: number
      detail?: string
    },
  ) => {
    const id = arg.id || _.uniqueId('notify')

    context.dispatch(EditorActions.addMessage, {
      id,
      title: arg.title,
      message: arg.message,
      detail: arg.detail,
      level: arg.level || 'info',
      timeout: arg.timeout,
    })
  },
)

export const removeNotification = operation((context, arg: { id: string }) => {
  context.dispatch(EditorActions.removeMessage, { id: arg.id })
})

//
// Change active element
//
export const changeActiveComposition = operation((context, { compositionId }: { compositionId: string }) => {
  context.dispatch(EditorActions.changeActiveComposition, {
    compositionId,
  })
})

export const changeActiveLayer = operation(({ dispatch }, layerId: string) => {
  dispatch(EditorActions.changeActiveLayer, { layerId })
})

export const addOrRemoveSelectClip = operation((context, args: { clipIds: string[] }) => {
  context.dispatch(EditorActions.addOrRemoveSelectClip, {
    clipIds: args.clipIds,
  })
})

export const changeSelectClip = operation((context, { clipIds }: { clipIds: string[] }) => {
  context.dispatch(EditorActions.changeSelectClip, { clipIds })
})

export const changeActiveParam = operation((context, { target }: { target: ParameterTarget | null }) => {
  context.dispatch(EditorActions.changeActiveParam, { target })
})

export const seekPreviewFrame = operation((context, { frame = undefined }: { frame?: number }) => {
  const currentPreviewFrame = getCurrentPreviewFrame(context.getStore)
  const activeComp = getActiveComp(context.getStore)
  const { previewPlaying } = context.getStore(RendererStore)

  if (!activeComp || previewPlaying) return

  frame = _.isNumber(frame) ? frame : currentPreviewFrame
  const overloadGuardedFrame = _.clamp(frame, 0, activeComp.durationFrames)
  context.dispatch(EditorActions.seekPreviewFrame, {
    frame: overloadGuardedFrame,
  })
})

//
// Import & Export
//
export const newProject = operation(async (context) => {
  await context.executeOperation(setActiveProject, {
    project: new Delir.Entity.Project({}),
  })
})

export const openProject = operation(async (context, { path }: { path: string }) => {
  const { project: projectJson } = decode(await native.fs.readFile(path)) as { project: unknown }
  const project = Delir.Exporter.deserializeProject(projectJson)
  const migrated = migrateProject(Delir.ProjectMigrator.migrate(project))

  await context.executeOperation(setActiveProject, {
    project: migrated,
    path,
  })
})

export const saveProject = operation(
  async (
    context,
    { path, silent = false, keepPath = false }: { path: string; silent?: boolean; keepPath?: boolean },
  ) => {
    const project = context.getStore(EditorStore).getState().project
    if (!project) return

    await native.fs.writeFile(path, encode({ project: Delir.Exporter.serializeProject(project) }))

    let newPath: string | null = path
    if (keepPath) {
      newPath = context.getStore(EditorStore).getState().projectPath
    }

    context.executeOperation(setActiveProject, { project, path: newPath }) // update path

    !silent &&
      (await context.executeOperation(notify, {
        message: t(t.k.saved),
        title: '',
        level: 'info',
        timeout: 1000,
      }))
  },
)

export const autoSaveProject = operation(async (context) => {
  const { project, projectPath } = context.getStore(EditorStore).getState()
  const isInRendering = context.getStore(RendererStore).isInRendering()

  if (isInRendering) return

  if (!project || !projectPath) {
    context.executeOperation(notify, {
      message: t(t.k.letsSave),
      title: '',
      level: 'info',
      timeout: NotificationTimeouts.verbose,
    })

    return
  }

  const frag = path.parse(projectPath)
  const autoSaveFileName = `${frag.name}.auto-saved${frag.ext}`
  const autoSavePath = path.join(frag.dir, autoSaveFileName)

  await context.executeOperation(saveProject, {
    path: autoSavePath,
    silent: true,
    keepPath: true,
  })

  context.executeOperation(notify, {
    message: t(t.k.autoSaved, { fileName: autoSaveFileName }),
    title: '',
    level: 'info',
    timeout: NotificationTimeouts.verbose,
  })
})

export const exportProjectPack = operation(async ({ getStore, executeOperation }, { dist }: { dist: string }) => {
  const project = cloneDeep(getProject(getStore)) as Delir.Entity.Project | null
  if (!project) return

  await executeOperation(notify, {
    level: 'info',
    timeout: NotificationTimeouts.verbose,
    message: t(t.k.packageExporting),
  })

  const tmpDir = path.join(native.app.paths.temp, `delirpp-export-${uuid()}`)
  const fileNames = new Set()
  const assetMap: ProjectPackAssetMap = {}
  await native.fs.mkdir(tmpDir)
  await Promise.all(
    (project.assets as Delir.Entity.Asset[]).map(async (asset) => {
      const assetPath = /^file:\/\/(.*)$/.exec(asset.path)?.[1]
      if (!assetPath) return

      const sourceFileName = path.basename(assetPath)
      let distFileName: string = sourceFileName
      {
        let idx = 0
        while (true) {
          if (!fileNames.has(distFileName)) break
          idx++
          const { name, ext } = path.parse(sourceFileName)
          distFileName = `${name} (${idx})${ext}`
        }
      }
      fileNames.add(distFileName)

      const ext = path.extname(assetPath)
      const tmpName = `${uuid()}${ext}`
      assetMap[asset.id] = { fileName: distFileName, tmpName }
      asset.patch({ path: `file:///__DELIR_TEMPORARY_/${tmpName}` })
      await native.fs.copyFile(assetPath, path.join(tmpDir, tmpName))
    }),
  )

  await native.fs.writeFile(
    path.join(tmpDir, 'project.msgpack'),
    encode({ project: Delir.Exporter.serializeProject(project), assets: assetMap }),
  )

  await native.archive.zipDirectory(tmpDir, dist)
  await executeOperation(notify, {
    level: 'info',
    timeout: NotificationTimeouts.verbose,
    message: t(t.k.packageExportCompleted),
  })
})

export const importProjectPack = operation(
  async ({ executeOperation }, { src, dist: distDir }: { src: string; dist: string }) => {
    const tmpDir = path.join(native.app.paths.temp, `delirpp-import-${uuid()}`)
    await native.fs.mkdir(tmpDir)
    await native.archive.unzip(src, tmpDir)

    const packProjectPath = path.join(tmpDir, 'project.msgpack')
    const { project: rawProject, assets } = decode(await native.fs.readFile(packProjectPath)) as {
      project: unknown
      assets: ProjectPackAssetMap
    }
    const project = Delir.Exporter.deserializeProject(rawProject)

    // Restore asset paths
    await Promise.all(
      Object.entries(assets).map(async ([id, { fileName, tmpName }]) => {
        const asset = project.findAsset(id)!
        await native.fs.moveFile(path.join(tmpDir, tmpName), path.join(distDir, fileName))
        asset.patch({ path: `file://${path.join(distDir, fileName)}` })
      }),
    )

    const projectPath = path.join(distDir, `${path.parse(src).name}.delir`)
    await native.fs.writeFile(projectPath, encode({ project: Delir.Exporter.serializeProject(project) }))
    await native.fs.remove(tmpDir)

    await executeOperation(setActiveProject, { project, path: projectPath })
  },
)

export const changePreferenceOpenState = operation((context, { open }: { open: boolean }) => {
  context.dispatch(EditorActions.changePreferenceOpenState, {
    open,
  })
})

//
// Internal clipboard
//
export const copyClips = operation(({ getStore, dispatch }) => {
  const clipIds = getSelectedClipIds(getStore)
  const comp = getActiveComp(getStore)!
  const firstLayerIndexOfSelection = comp.layers.findIndex((layer) => !!layer.findClip(clipIds[0]))

  const entities: ClipboardEntryClip['entities'] = []
  let offset = 0
  for (let idx = firstLayerIndexOfSelection; idx < comp.layers.length; idx++) {
    const layer = comp.layers[idx]

    // find clips in current layer
    const containedClips = clipIds
      .map((clipId) => layer.findClip(clipId))
      .filter((clip): clip is Delir.Entity.Clip => !!clip)

    entities[offset] = { offset, clips: containedClips }
    offset++
  }

  dispatch(EditorActions.setClipboardEntry, {
    entry: { type: 'clip', entities },
  })
})

export const cutClips = operation(({ executeOperation, getStore }) => {
  executeOperation(copyClips)
  executeOperation(ProjectOps.removeClips, { clipIds: getSelectedClipIds(getStore) })
})

export const pasteClipIntoLayer = operation(async (context, { layerId }: { layerId: string }) => {
  const entry = getClipboardEntry(context.getStore)
  if (entry?.type !== 'clip') return

  const { entities } = entry
  const project = getProject(context.getStore)!
  const placedFrame = getCurrentPreviewFrame(context.getStore)
  const composition = project.findLayerOwnerComposition(layerId)!
  const firstLayerIdxOfEntity = composition.layers.findIndex((layer) => layer.id === layerId)
  const headClipPlacedFrame = entities
    .flatMap(({ clips }) => clips)
    .reduce((headPlacedFrame: number, next) => Math.min(headPlacedFrame, next.placedFrame), Infinity)

  const commands: Command[] = []
  for (const { offset, clips } of entities) {
    const layer = composition.layers[Math.min(firstLayerIdxOfEntity + offset, composition.layers.length - 1)]

    for (const sourceClip of clips) {
      const clip = sourceClip.clone()

      clip.patch({
        placedFrame: sourceClip.placedFrame - headClipPlacedFrame + placedFrame,
      })

      context.dispatch(ProjectActions.addClip, {
        targetLayerId: layer.id,
        newClip: clip,
      })

      commands.push(new AddClipCommand(composition.id, layer.id, clip))
    }
  }

  await context.executeOperation(HistoryOps.pushHistory, {
    command: new HistoryGroup(commands),
  })

  await context.executeOperation(seekPreviewFrame, {})
})
