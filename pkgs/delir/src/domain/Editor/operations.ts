import type { ClipId, CompositionId, LayerId, ProjectData } from '@delirvfx/core2/document'
import _ from 'lodash'
import path from 'pathe'
import { v4 as uuid } from 'uuid'
import { ref } from 'valtio'
import { delir, delirUI } from '@/domain/delir'
import { isAssetAccessible } from '@/domain/Project/isAssetAccessible'
import { renderingState } from '@/domain/Renderer/renderingState'
import { appPaths } from '@/infra/appPaths'
import { assetFile } from '@/infra/assetFile'
import { canAccessSiblingFiles, fileSystem } from '@/infra/fileSystem'
import { translate } from '@/locales'
import { editorState } from './editorState'
import { NotificationTimeouts } from './models'
import type { DragEntity, NotificationEntry, ParameterTarget } from './types'

export const setDragEntity = (entity: DragEntity | null) => {
  editorState.dragEntity = entity
}

export const notify = ({ id = _.uniqueId('notify'), ...entry }: Omit<NotificationEntry, 'id'> & { id?: string }) => {
  editorState.notifications.push({ id, ...entry })
}

export const removeNotification = (id: string) => {
  _.remove(editorState.notifications, (entry) => entry.id === id)
}

export const changePreferenceOpenState = (open: boolean) => {
  editorState.preferenceOpened = open
}

export const changeHomeOpenState = (open: boolean) => {
  editorState.homeOpened = open
}

//
// Change active element
//
export const changeActiveComposition = (compositionId: CompositionId) => {
  if (delir.preview.getState().compositionId === compositionId) return
  delir.preview.setComposition(compositionId)
  changeSelectClip([])
}

/** Bars overlap the top and the bottom of the preview */
const PREVIEW_MARGIN = 40

/** Open the composition with the scale that shows the whole of it */
export const showWholeComposition = (compositionId: CompositionId) => {
  changeActiveComposition(compositionId)
  const { width, height } = delir.entities.get('compositions', compositionId)!
  delirUI.view.fit({ width, height }, PREVIEW_MARGIN)
}

export const changeActiveLayer = (layerId: LayerId) => {
  editorState.activeLayerId = layerId
}

export const changeSelectClip = (clipIds: readonly ClipId[]) => {
  delirUI.selection.set(clipIds)
  editorState.activeParam = null
}

/** Select the clip that has the parameter, and show the parameter */
export const changeActiveParam = (target: ParameterTarget | null) => {
  if (target) {
    const { type, entityId } = target
    const clipId = type === 'clip' ? entityId : delir.entities.get('effects', entityId)?.clipId
    if (!clipId) return
    delirUI.selection.set([clipId])
  }
  editorState.activeParam = target
}

/** The active parameter, unless its owner was removed or another clip was selected */
export const getActiveParam = (): ParameterTarget | null => {
  const { activeParam } = editorState
  if (!activeParam) return null
  const { type, entityId } = activeParam
  const clipId = type === 'clip' ? entityId : delir.entities.get('effects', entityId)?.clipId
  return clipId && delirUI.selection.getClipIds().includes(clipId) ? activeParam : null
}

//
// Undo
//
export const undo = () => delir.history.undo()
export const redo = () => delir.history.redo()

//
// Import & Export
//
const resetEditor = (projectPath: string | null) => {
  Object.assign(editorState, { projectPath, activeLayerId: null, activeParam: null, clipboard: null })
  delirUI.selection.set([])
}

/** Show the project that was just opened. Its first composition is opened, to not leave the views empty. */
const showOpenedProject = async (projectPath: string | null) => {
  resetEditor(projectPath)
  // The project can be opened without the home screen, such as by dropping its file
  changeHomeOpenState(false)
  const compositionId = delir.entities.getChildIds('compositions').at(0)
  if (compositionId) showWholeComposition(compositionId as CompositionId)
  await notifyMissingAssets()
}

const MISSING_ASSETS_NOTIFICATION_ID = 'missing-assets'

/** Tell which media can't be read, because they are just missing in the preview */
const notifyMissingAssets = async () => {
  removeNotification(MISSING_ASSETS_NOTIFICATION_ID)

  const assets = delir.entities.getChildIds('assets').map((id) => delir.entities.get('assets', id)!)
  const accessibilities = await Promise.all(assets.map(({ path }) => isAssetAccessible(path)))
  const missingAssets = assets.filter((_, index) => !accessibilities[index])
  if (missingAssets.length === 0) return

  notify({
    id: MISSING_ASSETS_NOTIFICATION_ID,
    title: translate('editor.missingAssets.title', { count: missingAssets.length }),
    message: translate('editor.missingAssets.message'),
    detail: missingAssets.map(({ name, path }) => `${name}\n  ${path}`).join('\n'),
    level: 'error',
  })
}

export const newProject = (data?: ProjectData) => {
  delir.load(data)
  resetEditor(null)
}

export const openProject = async (projectPath: string) => {
  await delir.open(await fileSystem.readFile(projectPath))
  await showOpenedProject(projectPath)
}

export const saveProject = async (projectPath: string) => {
  await fileSystem.writeFile(projectPath, await delir.encode())
  editorState.projectPath = projectPath
  notify({ message: translate('editor.saved'), level: 'info', timeout: 1000 })
}

export const autoSaveProject = async () => {
  if (renderingState.isInRendering) return

  const { projectPath } = editorState
  if (!projectPath || !canAccessSiblingFiles) {
    notify({ message: translate('editor.letsSave'), level: 'info', timeout: NotificationTimeouts.verbose })
    return
  }

  const { name, ext, dir } = path.parse(projectPath)
  const fileName = `${name}.auto-saved${ext}`
  await fileSystem.writeFile(path.join(dir, fileName), await delir.encode())
  notify({ message: translate('editor.autoSaved', { fileName }), level: 'info', timeout: NotificationTimeouts.verbose })
}

const PACKED_PROJECT_NAME = 'project.cbor'
/** Name in the packages made before CBOR was adopted */
const LEGACY_PACKED_PROJECT_NAME = 'project.msgpack'

export const exportProjectPack = async (destPath: string) => {
  notify({ level: 'info', timeout: NotificationTimeouts.verbose, message: translate('editor.packageExporting') })

  const packedAssets: Record<string, { fileName: string; tmpName: string }> = {}
  const assetPaths: Record<string, string> = {}
  const sources: { from: string; tmpName: string }[] = []
  const fileNames = new Set<string>()
  for (const id of delir.entities.getChildIds('assets')) {
    const from = assetFile.toFilePath(delir.entities.get('assets', id)!.path)
    if (from === null) continue

    const { name, ext } = path.parse(from)
    let fileName = `${name}${ext}`
    for (let index = 1; fileNames.has(fileName); index++) fileName = `${name} (${index})${ext}`
    fileNames.add(fileName)

    const tmpName = `${uuid()}${ext}`
    packedAssets[id] = { fileName, tmpName }
    assetPaths[id] = `file:///__DELIR_TEMPORARY_/${tmpName}`
    sources.push({ from, tmpName })
  }
  // Encode before copying files, so that edits during the copy aren't included
  const project = await delir.encode({ assetPaths, packedAssets })

  const tmpDir = path.join(appPaths.temp, `delirpp-export-${uuid()}`)
  await fileSystem.createDirectory(tmpDir)
  await Promise.all(sources.map(({ from, tmpName }) => fileSystem.copyFile(from, path.join(tmpDir, tmpName))))
  await fileSystem.writeFile(path.join(tmpDir, PACKED_PROJECT_NAME), project)
  await fileSystem.zipDirectory(tmpDir, destPath)
  await fileSystem.remove(tmpDir)
  notify({ level: 'info', timeout: NotificationTimeouts.verbose, message: translate('editor.packageExportCompleted') })
}

export const importProjectPack = async ({ src, dist }: { src: string; dist: string | null }) => {
  const distDir = dist ?? assetFile.createDirectoryPath()!
  const tmpDir = path.join(appPaths.temp, `delirpp-import-${uuid()}`)
  await fileSystem.createDirectory(tmpDir)
  await fileSystem.unzip(src, tmpDir)

  const projectFilePath = path.join(tmpDir, PACKED_PROJECT_NAME)
  const bytes = await fileSystem.readFile(
    (await fileSystem.exists(projectFilePath)) ? projectFilePath : path.join(tmpDir, LEGACY_PACKED_PROJECT_NAME),
  )
  const packedAssets = Object.entries((await delir.readPackedAssets(bytes)) ?? {})
  await Promise.all(
    packedAssets.map(([, { fileName, tmpName }]) =>
      fileSystem.moveFile(path.join(tmpDir, tmpName), path.join(distDir, fileName)),
    ),
  )
  await delir.open(bytes, {
    assetPaths: Object.fromEntries(
      packedAssets.map(([id, { fileName }]) => [id, assetFile.toSavedPath(path.join(distDir, fileName))]),
    ),
  })
  await fileSystem.remove(tmpDir)

  // Without a directory chosen by the user, the project has to be saved to a place that can be found again
  if (dist === null) return showOpenedProject(null)

  const projectPath = path.join(distDir, `${path.parse(src).name}.delir`)
  await fileSystem.writeFile(projectPath, await delir.encode())
  await showOpenedProject(projectPath)
}

//
// Internal clipboard
//
export const copyClips = () => {
  const clipIds = delirUI.selection.getClipIds()
  if (clipIds.length > 0) editorState.clipboard = ref(delir.commands.clips.copy(clipIds))
}

export const cutClips = () => {
  copyClips()
  removeSelectedClips()
}

export const removeSelectedClips = () => {
  delir.transact(() => {
    for (const id of delirUI.selection.getClipIds()) delir.commands.clips.remove(id)
  })
}

export const pasteClipsIntoLayer = (layerId: LayerId) => {
  const { clipboard } = editorState
  if (!clipboard) return
  delir.commands.clips.paste(clipboard, { layerId, frame: delir.preview.getState().seekFrame })
}
