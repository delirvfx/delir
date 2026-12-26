import type { DelirDocument } from '../DelirDocument'
import { createId } from '../id'
import { createOrderSequence } from '../order'
import type { Clip, ClipId, Effect, Keyframe, LayerId, ParamValue, RendererId } from '../schema'
import { removeEffect } from './effects'
import { getEntity } from './helpers'
import { createKeyframe, removeKeyframesOf, resolveValueChange } from './keyframes'

/** Copied clips, which can be pasted after the originals were changed or removed */
export interface ClipSnapshot {
  clips: {
    clip: Omit<Clip, 'id' | 'layerId'>
    /** Number of layers below the frontmost copied layer */
    layerOffset: number
    keyframes: Omit<Keyframe, 'id' | 'ownerId'>[]
    effects: { effect: Omit<Effect, 'id' | 'clipId' | 'order'>; keyframes: Omit<Keyframe, 'id' | 'ownerId'>[] }[]
  }[]
}

/** New placement of a clip on the timeline */
export interface ClipPlacement {
  clipId: ClipId
  placedFrame: number
  durationFrames: number
}

/** New value of a parameter of a clip */
export interface ParamChange {
  clipId: ClipId
  paramName: string
  frameOnClip: number
  value: ParamValue
}

export const createClipCommands = (document: DelirDocument) => ({
  add: (props: {
    layerId: LayerId
    renderer: RendererId
    placedFrame: number
    durationFrames: number
    params?: Record<string, ParamValue>
  }): ClipId =>
    document.transact(() => {
      const { layerId, renderer, params = {} } = props
      getEntity(document, 'layers', layerId)
      const id = createId()
      document.put('clips', { id, layerId, renderer, ...normalizePlacement(props), expressions: {} })
      for (const [paramName, value] of Object.entries(params)) {
        document.put('keyframes', createKeyframe({ ownerId: id, paramName, frameOnClip: 0, value }))
      }
      return id
    }),

  setPlacements: (placements: readonly ClipPlacement[]) =>
    document.transact(() => {
      for (const { clipId, ...placement } of placements) {
        document.put('clips', { ...getEntity(document, 'clips', clipId), ...normalizePlacement(placement) })
      }
    }),

  /** Write values given by `spatial.transform` */
  applyParamChanges: (changes: readonly ParamChange[]) =>
    document.transact(() => {
      for (const { clipId, paramName, frameOnClip, value } of changes) {
        getEntity(document, 'clips', clipId)
        document.put('keyframes', resolveValueChange(document, { ownerId: clipId, paramName, frameOnClip, value }))
      }
    }),

  /** Move clips by the number of layers that brings the base clip to the destination */
  moveToLayer: (clipIds: readonly ClipId[], destination: { baseClipId: ClipId; layerId: LayerId }) =>
    document.transact(() => {
      for (const [clipId, layerId] of resolveDestinations(document, clipIds, destination)) {
        document.put('clips', { ...getEntity(document, 'clips', clipId), layerId })
      }
    }),

  /** Same as `moveToLayer`, but keeps the clips and puts their copies */
  copyToLayer: (clipIds: readonly ClipId[], destination: { baseClipId: ClipId; layerId: LayerId }): ClipId[] =>
    document.transact(() =>
      resolveDestinations(document, clipIds, destination).map(([clipId, layerId]) => {
        const [{ clip, ...rest }] = takeSnapshot(document, [clipId]).clips
        return insertClip(document, { ...rest, clip }, layerId, clip.placedFrame)
      }),
    ),

  copy: (clipIds: readonly ClipId[]): ClipSnapshot => takeSnapshot(document, clipIds),

  /** Paste clips so that the earliest one begins at the frame and the frontmost ones are on the layer */
  paste: (snapshot: ClipSnapshot, { layerId, frame }: { layerId: LayerId; frame: number }): ClipId[] =>
    document.transact(() => {
      const layerIds = document.getChildIds('layers', getEntity(document, 'layers', layerId).compositionId)
      const layerIndex = layerIds.indexOf(layerId)
      const headFrame = Math.min(...snapshot.clips.map(({ clip }) => clip.placedFrame))
      return snapshot.clips.map((entry) =>
        insertClip(
          document,
          entry,
          layerIds[Math.min(layerIndex + entry.layerOffset, layerIds.length - 1)],
          entry.clip.placedFrame - headFrame + frame,
        ),
      )
    }),

  remove: (id: ClipId) => document.transact(() => removeClip(document, id)),
})

export const removeClip = (document: DelirDocument, id: ClipId) => {
  getEntity(document, 'clips', id)
  for (const effectId of document.getChildIds('effects', id)) removeEffect(document, effectId)
  removeKeyframesOf(document, id)
  document.delete('clips', id)
}

const normalizePlacement = ({ placedFrame, durationFrames }: Omit<ClipPlacement, 'clipId'>) => ({
  placedFrame: Math.round(placedFrame),
  durationFrames: Math.max(1, Math.round(durationFrames)),
})

export const resolveDestinations = (
  document: DelirDocument,
  clipIds: readonly ClipId[],
  { baseClipId, layerId }: { baseClipId: ClipId; layerId: LayerId },
): [ClipId, LayerId][] => {
  const layerIds = document.getChildIds('layers', getEntity(document, 'layers', layerId).compositionId)
  const indexOf = (clipId: ClipId) => layerIds.indexOf(getEntity(document, 'clips', clipId).layerId)
  const movement = layerIds.indexOf(layerId) - indexOf(baseClipId)
  if (movement === 0) return []

  return clipIds.map((clipId) => [
    clipId,
    layerIds[Math.max(0, Math.min(indexOf(clipId) + movement, layerIds.length - 1))],
  ])
}

const takeSnapshot = (document: DelirDocument, clipIds: readonly ClipId[]): ClipSnapshot => {
  const clips = clipIds.map((id) => getEntity(document, 'clips', id))
  const indexOfLayer = ({ layerId }: Clip) =>
    document.getChildIds('layers', getEntity(document, 'layers', layerId).compositionId).indexOf(layerId)
  const frontmostIndex = Math.min(...clips.map(indexOfLayer))
  const copyKeyframes = (ownerId: string) =>
    document.getChildIds('keyframes', ownerId).map((id) => {
      const { id: _, ownerId: __, ...keyframe } = getEntity(document, 'keyframes', id)
      return keyframe
    })

  return {
    clips: clips.map((source) => {
      const { id, layerId: _, ...clip } = source
      return {
        clip,
        layerOffset: indexOfLayer(source) - frontmostIndex,
        keyframes: copyKeyframes(id),
        effects: document.getChildIds('effects', id).map((effectId) => {
          const { id: _, clipId: __, order: ___, ...effect } = getEntity(document, 'effects', effectId)
          return { effect, keyframes: copyKeyframes(effectId) }
        }),
      }
    }),
  }
}

const insertClip = (
  document: DelirDocument,
  { clip, keyframes, effects }: Omit<ClipSnapshot['clips'][number], 'layerOffset'>,
  layerId: LayerId,
  placedFrame: number,
): ClipId => {
  const clipId = createId()
  document.put('clips', { ...clip, id: clipId, layerId, placedFrame })
  for (const keyframe of keyframes) document.put('keyframes', { ...keyframe, id: createId(), ownerId: clipId })

  const orders = createOrderSequence(effects.length)
  effects.forEach(({ effect, keyframes }, index) => {
    const effectId = createId()
    document.put('effects', { ...effect, id: effectId, clipId, order: orders[index] })
    for (const keyframe of keyframes) document.put('keyframes', { ...keyframe, id: createId(), ownerId: effectId })
  })
  return clipId
}
