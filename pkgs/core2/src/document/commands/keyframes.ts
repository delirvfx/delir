import type { DelirDocument, DocumentReader } from '../DelirDocument'
import { createId } from '../id'
import type { ClipId, EffectId, Keyframe, KeyframeId, ParamValue } from '../schema'
import { getEntity } from './helpers'

export type KeyframePatch = Partial<Pick<Keyframe, 'value' | 'frameOnClip' | 'easeInParam' | 'easeOutParam'>>

interface KeyframeTarget {
  ownerId: ClipId | EffectId
  paramName: string
  frameOnClip: number
}

export const createKeyframeCommands = (document: DelirDocument) => ({
  /** Change the keyframe at the frame, or add one there */
  set: (
    { ownerId, paramName, frameOnClip }: KeyframeTarget,
    patch: KeyframePatch & { value: ParamValue },
  ): KeyframeId =>
    document.transact(() => {
      if (!document.get('clips', ownerId)) getEntity(document, 'effects', ownerId)
      const frame = normalizeFrame(frameOnClip)
      const existing = document.getTrack(ownerId, paramName).find((keyframe) => keyframe.frameOnClip === frame)
      const keyframe = existing
        ? patchKeyframe(existing, patch)
        : createKeyframe({ ownerId, paramName, frameOnClip: frame, ...patch })
      document.put('keyframes', keyframe)
      return keyframe.id
    }),

  update: (id: KeyframeId, patch: KeyframePatch) =>
    document.transact(() => document.put('keyframes', patchKeyframe(getEntity(document, 'keyframes', id), patch))),

  remove: (id: KeyframeId) =>
    document.transact(() => {
      getEntity(document, 'keyframes', id)
      document.delete('keyframes', id)
    }),
})

/**
 * Get the keyframe that changes the value shown at the frame.
 * A parameter without animation keeps being constant instead of getting a keyframe at the frame.
 */
export const resolveValueChange = (
  document: Pick<DocumentReader, 'getTrack'>,
  { ownerId, paramName, frameOnClip, value }: KeyframeTarget & { value: ParamValue },
): Keyframe => {
  const track = document.getTrack(ownerId, paramName)
  const frame = track.length > 1 ? normalizeFrame(frameOnClip) : (track.at(0)?.frameOnClip ?? 0)
  const existing = track.find((keyframe) => keyframe.frameOnClip === frame)
  return existing ? { ...existing, value } : createKeyframe({ ownerId, paramName, frameOnClip: frame, value })
}

export const createKeyframe = (props: KeyframeTarget & KeyframePatch & { value: ParamValue }): Keyframe =>
  patchKeyframe({ id: createId(), easeInParam: [1, 1], easeOutParam: [0, 0], ...props }, {})

export const removeKeyframesOf = (document: DelirDocument, ownerId: ClipId | EffectId) => {
  for (const id of document.getChildIds('keyframes', ownerId)) document.delete('keyframes', id)
}

const patchKeyframe = (keyframe: Keyframe, patch: KeyframePatch): Keyframe => {
  const patched = { ...keyframe, ...patch }
  return {
    ...patched,
    frameOnClip: normalizeFrame(patched.frameOnClip),
    // The curve must not go back in time
    easeInParam: [clampRate(patched.easeInParam[0]), patched.easeInParam[1]],
    easeOutParam: [clampRate(patched.easeOutParam[0]), patched.easeOutParam[1]],
  }
}

const clampRate = (rate: number) => Math.max(0, Math.min(rate, 1))
const normalizeFrame = (frame: number) => Math.max(0, Math.round(frame))
