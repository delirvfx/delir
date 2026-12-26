import type * as Delir from '@delirvfx/core'
import { useFleurContext } from '@fleur/react'
import type { ParameterTarget } from '@/domain/Editor/types'
import * as ProjectOps from '@/domain/Project/operations'
import { useEventCallback } from '@/utils/hooks'

export interface KeyframePatch {
  value?: Delir.Entity.KeyframeValueTypes
  easeInParam?: [number, number]
  easeOutParam?: [number, number]
  frameOnClip?: number
}

/** Operations on keyframes, regardless of whether the clip or its effect has the parameter */
export const useKeyframeOperations = (clipId: string) => {
  const { executeOperation } = useFleurContext()

  const saveKeyframe = useEventCallback(
    ({ type, entityId, paramName }: ParameterTarget, frameOnClip: number, patch: KeyframePatch) => {
      if (type === 'clip') {
        executeOperation(ProjectOps.createOrModifyClipKeyframe, { clipId, paramName, frameOnClip, patch })
      } else {
        executeOperation(ProjectOps.createOrModifyEffectKeyframe, {
          clipId,
          effectId: entityId,
          paramName,
          frameOnClip,
          patch,
        })
      }
    },
  )

  const modifyKeyframes = useEventCallback(
    ({ type, entityId, paramName }: ParameterTarget, patches: { keyframeId: string; patch: KeyframePatch }[]) => {
      executeOperation(ProjectOps.modifyKeyframes, {
        clipId,
        effectId: type === 'effect' ? entityId : undefined,
        paramName,
        patches,
      })
    },
  )

  const removeKeyframe = useEventCallback(({ type, entityId, paramName }: ParameterTarget, keyframeId: string) => {
    if (type === 'clip') {
      executeOperation(ProjectOps.removeKeyframe, { clipId, paramName, keyframeId })
    } else {
      executeOperation(ProjectOps.removeEffectKeyframe, { clipId, effectId: entityId, paramName, keyframeId })
    }
  })

  return { saveKeyframe, modifyKeyframes, removeKeyframe }
}
