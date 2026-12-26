import {
  type AssetId,
  CLIP_TYPES,
  type CompositionId,
  findClipTypeForFile,
  type KeyframePatch,
  type LayerId,
  type ParamValue,
  type Position,
  type RendererId,
} from '@delirvfx/core2'
import { delir } from '@/domain/delir'
import { NotificationTimeouts } from '@/domain/Editor/models'
import { notify } from '@/domain/Editor/operations'

/** Get the framerate of the composition that has the layer, which is the default duration of clips */
const getFramerate = (layerId: LayerId) =>
  delir.entities.get('compositions', delir.entities.get('layers', layerId)!.compositionId)!.framerate

export const createComposition = (props: Parameters<typeof delir.commands.compositions.add>[0]): CompositionId =>
  delir.transact(() => {
    const compositionId = delir.commands.compositions.add(props)
    delir.commands.layers.add({ compositionId })
    return compositionId
  })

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

export const addClipWithAsset = ({
  layerId,
  assetId,
  placedFrame = 0,
  durationFrames = 100,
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
    notify({
      message: `plugin not available for \`${asset.fileType}\``,
      title: '😢 Supported plugin not available',
      level: 'info',
      timeout: NotificationTimeouts.error,
    })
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
