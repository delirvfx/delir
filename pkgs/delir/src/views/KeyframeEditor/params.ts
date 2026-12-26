import * as Delir from '@delirvfx/core'
import type { StoreGetter } from '@fleur/fleur'
import type { ParameterTarget } from '@/domain/Editor/types'
import RendererStore from '@/domain/Renderer/RendererStore'
import type { SpreadType } from '@/utils/Spread'

type Clip = SpreadType<Delir.Entity.Clip>

/** Clip or effect that has parameters */
export type ParamOwner = Clip | SpreadType<Delir.Entity.Effect>

export interface ParamEntry {
  target: ParameterTarget
  owner: ParamOwner
  descriptor: Delir.AnyParameterTypeDescriptor
}

export const getClipParams = (clip: Clip): ParamEntry[] =>
  Delir.Engine.Renderers.getInfo(clip.renderer).parameter.properties.map((descriptor) => ({
    target: { type: 'clip', entityId: clip.id, paramName: descriptor.paramName },
    owner: clip,
    descriptor,
  }))

/** Returns nothing when the plugin of the effect is missing */
export const getEffectParams = (getStore: StoreGetter, effect: SpreadType<Delir.Entity.Effect>): ParamEntry[] =>
  (getStore(RendererStore).getPostEffectParametersById(effect.processor) ?? []).map((descriptor) => ({
    target: { type: 'effect', entityId: effect.id, paramName: descriptor.paramName },
    owner: effect,
    descriptor,
  }))

export const isSameParam = (a: ParameterTarget | null, b: ParameterTarget | null) =>
  a != null && b != null && a.type === b.type && a.entityId === b.entityId && a.paramName === b.paramName

export const findParam = (getStore: StoreGetter, clip: Clip, target: ParameterTarget | null): ParamEntry | null =>
  [...getClipParams(clip), ...clip.effects.flatMap((effect) => getEffectParams(getStore, effect))].find((param) =>
    isSameParam(param.target, target),
  ) ?? null

export const sortKeyframes = (keyframes: readonly Delir.Entity.Keyframe[] = []) =>
  keyframes.toSorted((a, b) => a.frameOnClip - b.frameOnClip)

/** Whether values between keyframes follow the curve, instead of switching at keyframes */
export const isInterpolated = ({ type }: Delir.AnyParameterTypeDescriptor) =>
  type === 'NUMBER' || type === 'FLOAT' || type === 'COLOR_RGB' || type === 'COLOR_RGBA'
