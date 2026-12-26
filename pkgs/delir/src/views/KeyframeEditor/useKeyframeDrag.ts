import type { KeyframeId } from '@delirvfx/core2/document'
import type { TimelineView } from '@delirvfx/core2/geometry'
import type { MouseEvent } from 'react'
import { delir } from '@/domain/delir'
import { useEventCallback } from '@/utils/hooks'
import { trackMouseDrag } from '@/utils/mouseDrag'
import type { Snapping } from '../Timeline/useSnapping'

/** Move a keyframe along the time axis by dragging */
export const useKeyframeDrag = ({ view, snapping }: { view: TimelineView; snapping: Snapping }) =>
  useEventCallback((keyframeId: KeyframeId, e: MouseEvent) => {
    if (e.button !== 0) return

    const calcDrag = (pixels: number, event: globalThis.MouseEvent) =>
      delir.timeline.dragKeyframe(keyframeId, { view, pixels, snap: snapping.isEnabled(event) })

    trackMouseDrag(e, {
      onMove: ({ x }, event) => {
        const drag = calcDrag(x, event)
        if (!drag) return
        const { frameOnClip, snappedFrame } = drag
        delir.preview.setOverrides({ keyframes: [{ keyframeId, patch: { frameOnClip } }] })
        snapping.showGuide(snappedFrame)
      },
      onEnd: ({ x }, event) => {
        const drag = calcDrag(x, event)
        if (drag) delir.commands.keyframes.update(keyframeId, { frameOnClip: drag.frameOnClip })
        delir.preview.clearOverrides()
        snapping.showGuide(null)
      },
    })
  })
