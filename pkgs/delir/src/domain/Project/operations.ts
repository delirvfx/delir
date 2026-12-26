import type {
  AssetId,
  CompositionId,
  KeyframePatch,
  LayerId,
  ParamValue,
  Position,
  RendererId,
} from '@delirvfx/core2/document'
import { CLIP_TYPES, findClipTypeForFile } from '@delirvfx/core2/params'
import { extname } from 'pathe'
import { delir } from '@/domain/delir'
import { NotificationTimeouts } from '@/domain/Editor/models'
import { notify } from '@/domain/Editor/operations'
import { assetFile } from '@/infra/assetFile'

/** Get the framerate of the composition that has the layer, which is the default duration of clips */
const getFramerate = (layerId: LayerId) =>
  delir.entities.get('compositions', delir.entities.get('layers', layerId)!.compositionId)!.framerate

export const createComposition = (props: Parameters<typeof delir.commands.compositions.add>[0]): CompositionId =>
  delir.transact(() => {
    const compositionId = delir.commands.compositions.add(props)
    delir.commands.layers.add({ compositionId })
    return compositionId
  })

/** Make a file available to the project. It isn't added to the assets yet. */
export const importMedia = async (file: File) => ({
  name: file.name,
  fileType: extname(file.name).slice(1).toLowerCase(),
  path: await assetFile.importFile(file),
})

export const addAssets = async (files: readonly File[]) => {
  const media = await Promise.all(files.map(importMedia))
  delir.transact(() => {
    for (const asset of media) delir.commands.assets.add(asset)
  })
}

/** Add a clip at the current frame unless it is given */
export const addClip = ({
  layerId,
  renderer,
  placedFrame = delir.preview.getState().seekFrame,
  durationFrames = getFramerate(layerId),
}: {
  layerId: LayerId
  renderer: RendererId
  placedFrame?: number
  durationFrames?: number
}) => delir.commands.clips.add({ layerId, renderer, placedFrame, durationFrames })

/** Default duration of a clip that plays an asset */
const ASSET_CLIP_FRAMES = 100

const notifyUnsupportedFile = (fileType: string) => {
  notify({
    message: `plugin not available for \`${fileType}\``,
    title: 'Supported plugin not available',
    level: 'info',
    timeout: NotificationTimeouts.error,
  })
}

/** Import the files that clips can play, and tell about the others */
const importPlayableMedia = async (files: readonly File[]) => {
  const playableFiles = files.filter(({ name }) => {
    const fileType = extname(name).slice(1).toLowerCase()
    if (findClipTypeForFile(fileType)) return true
    notifyUnsupportedFile(fileType)
    return false
  })
  return Promise.all(playableFiles.map(importMedia))
}

/** Import files, and put them on the layer one after another */
export const addClipsWithFiles = async (layerId: LayerId, files: readonly File[], placedFrame: number) => {
  const media = await importPlayableMedia(files)
  // The layer can be removed while importing
  if (media.length === 0 || !delir.entities.get('layers', layerId)) return

  delir.transact(() => {
    media.forEach((asset, index) => {
      const assetId = delir.commands.assets.add(asset)
      addClipWithAsset({ layerId, assetId, placedFrame: placedFrame + ASSET_CLIP_FRAMES * index })
    })
  })
}

/** Import files, and put each of them on a new layer. The first file comes to the front. */
export const addLayersWithFiles = async (compositionId: CompositionId, files: readonly File[]) => {
  const media = await importPlayableMedia(files)
  if (media.length === 0 || !delir.entities.get('compositions', compositionId)) return

  delir.transact(() => {
    for (const asset of media.toReversed()) {
      addLayerWithAsset({ compositionId, assetId: delir.commands.assets.add(asset) })
    }
  })
}

export const addClipWithAsset = ({
  layerId,
  assetId,
  placedFrame = 0,
  durationFrames = ASSET_CLIP_FRAMES,
}: {
  layerId: LayerId
  assetId: AssetId
  placedFrame?: number
  durationFrames?: number
}) => {
  const asset = delir.entities.get('assets', assetId)
  if (!asset) return

  const clipType = findClipTypeForFile(asset.fileType)
  if (!clipType) {
    notifyUnsupportedFile(asset.fileType)
    return
  }

  const { renderer, paramName } = clipType
  const params = { [paramName]: { type: 'asset' as const, assetId } }
  delir.commands.clips.add({ layerId, renderer, placedFrame, durationFrames, params })
}

export const addLayerWithAsset = ({
  compositionId,
  assetId,
  at = 'first',
}: {
  compositionId: CompositionId
  assetId: AssetId
  at?: Position
}) => {
  const { framerate } = delir.entities.get('compositions', compositionId)!
  delir.transact(() => {
    const layerId = delir.commands.layers.add({ compositionId, at })
    addClipWithAsset({ layerId, assetId, durationFrames: framerate })
  })
}

/** Get where to move an item so that it comes to the index of the list */
export const getPositionAt = (ids: readonly string[], movingId: string, index: number): Position =>
  index < ids.indexOf(movingId) ? { before: ids[index] } : { after: ids[index] }

/** Change the value at the frame of a clip or an effect. A parameter that can't be animated has only one value. */
export const setKeyframe = (
  {
    type,
    ownerId,
    paramName,
    frameOnClip,
  }: { type: 'clip' | 'effect'; ownerId: string; paramName: string; frameOnClip: number },
  patch: KeyframePatch & { value: ParamValue },
) => {
  const descriptor = getParameters(type, ownerId).find((descriptor) => descriptor.paramName === paramName)
  if (!descriptor) return
  if (descriptor.animatable) {
    delir.commands.keyframes.set({ ownerId, paramName, frameOnClip }, patch)
  } else {
    const { value } = patch
    delir.commands.keyframes.set({ ownerId, paramName, frameOnClip: 0 }, { value })
  }
}

/** Parameters of a clip or an effect. Empty when its plugin is missing. */
export const getParameters = (type: 'clip' | 'effect', ownerId: string) => {
  if (type === 'clip') {
    const clip = delir.entities.get('clips', ownerId)
    return clip ? CLIP_TYPES[clip.renderer].parameters.properties : []
  }
  const effect = delir.entities.get('effects', ownerId)
  return (effect && delir.getEffectParameters(effect.processor)) ?? []
}
