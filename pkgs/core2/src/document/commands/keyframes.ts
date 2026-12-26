import type { DelirDocument, DocumentReader } from '../DelirDocument'
import { createId } from '../id'
import {
  type ClipId,
  type EffectId,
  type Keyframe,
  type KeyframeCurve,
  type KeyframeId,
  LINEAR_CURVE,
  type ParamValue,
} from '../schema'
import { getEntity } from './helpers'

export type KeyframePatch = Partial<Pick<Keyframe, 'value' | 'frameOnClip' | 'curve'>>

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
  patchKeyframe({ id: createId(), curve: LINEAR_CURVE, ...props }, {})

export const removeKeyframesOf = (document: DelirDocument, ownerId: ClipId | EffectId) => {
  for (const id of document.getChildIds('keyframes', ownerId)) document.delete('keyframes', id)
}

/** Apply a patch, keeping the values valid */
export const patchKeyframe = (keyframe: Keyframe, patch: KeyframePatch): Keyframe => {
  const patched = { ...keyframe, ...patch }
  return {
    ...patched,
    frameOnClip: normalizeFrame(patched.frameOnClip),
    curve: normalizeCurve(patched.curve),
  }
}

/** Keep the curve from going back in time */
const normalizeCurve = (curve: KeyframeCurve): KeyframeCurve => {
  if (curve.type !== 'bezier') return curve
  const [x1, y1, x2, y2] = curve.points
  return { type: 'bezier', points: [clampRate(x1), y1, clampRate(x2), y2] }
}

const clampRate = (rate: number) => Math.max(0, Math.min(rate, 1))
const normalizeFrame = (frame: number) => Math.max(0, Math.round(frame))
