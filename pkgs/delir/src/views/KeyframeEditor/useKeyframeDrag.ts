import type * as Delir from '@delirvfx/core'
import { type MouseEvent, useState } from 'react'
import type { ParameterTarget } from '@/domain/Editor/types'
import { useEventCallback } from '@/utils/hooks'
import { trackMouseDrag } from '@/utils/mouseDrag'
import type { SpreadType } from '@/utils/Spread'
import type { TimelineScale } from '../Timeline/timelineScale'
import type { Snapping } from '../Timeline/useSnapping'
import { useKeyframeOperations } from './useKeyframeOperations'

/** Move a keyframe along the time axis by dragging */
export const useKeyframeDrag = ({
  clip,
  scale,
  snapping,
}: {
  clip: SpreadType<Delir.Entity.Clip>
  scale: TimelineScale
  snapping: Snapping
}) => {
  const { modifyKeyframes } = useKeyframeOperations(clip.id)
  const [drag, setDrag] = useState<{ keyframeId: string; frameOnClip: number } | null>(null)

  const beginKeyframeDrag = useEventCallback(
    (target: ParameterTarget, keyframe: Delir.Entity.Keyframe, e: MouseEvent) => {
      if (e.button !== 0) return

      const calcFrame = (x: number, event: globalThis.MouseEvent) => {
        const edges = [clip.placedFrame + keyframe.frameOnClip]
        return Math.max(0, keyframe.frameOnClip + snapping.snap({ edges, movement: scale.pxToFrames(x), event }))
      }

      trackMouseDrag(e, {
        onMove: ({ x }, event) => setDrag({ keyframeId: keyframe.id, frameOnClip: calcFrame(x, event) }),
        onEnd: ({ x }, event) => {
          const frameOnClip = calcFrame(x, event)
          setDrag(null)
          snapping.clearSnap()
          if (frameOnClip !== keyframe.frameOnClip) {
            modifyKeyframes(target, [{ keyframeId: keyframe.id, patch: { frameOnClip } }])
          }
        },
      })
    },
  )

  /** Position to draw the keyframe at, which follows the pointer while dragging */
  const getDisplayFrame = ({ id, frameOnClip }: Delir.Entity.Keyframe) =>
    drag?.keyframeId === id ? drag.frameOnClip : frameOnClip

  return { beginKeyframeDrag, getDisplayFrame }
}
