import type * as Delir from '@delirvfx/core'
import { useFleurContext } from '@fleur/react'
import { useMemo, useState } from 'react'
import { getCurrentPreviewFrame } from '@/domain/Editor/selectors'
import { useEventCallback } from '@/utils/hooks'
import type { SpreadType } from '@/utils/Spread'
import { snapMovement } from './snap'
import type { TimelineScale } from './timelineScale'

const SNAP_DISTANCE_PX = 6

export interface Snapping {
  /** Returns the movement in frames, adjusted to the nearest edge, playhead or end of the composition */
  snap: (arg: {
    edges: readonly number[]
    movement: number
    /** Clips moving together, which can't be a target */
    movingClipIds?: readonly string[]
    /** Snapping is suspended while the command key is held */
    event: { metaKey: boolean; ctrlKey: boolean }
  }) => number
  clearSnap: () => void
}

export const useSnapping = ({
  comp,
  scale,
  enabled,
}: {
  comp: SpreadType<Delir.Entity.Composition> | null
  scale: TimelineScale
  enabled: boolean
}) => {
  const { getStore } = useFleurContext()
  /** Frame to draw the guide on */
  const [snappedFrame, setSnappedFrame] = useState<number | null>(null)

  const snap: Snapping['snap'] = useEventCallback(({ edges, movement, movingClipIds = [], event }) => {
    if (!enabled || !comp || event.metaKey || event.ctrlKey) {
      setSnappedFrame(null)
      return movement
    }

    const clipEdges = comp.layers
      .flatMap((layer) => layer.clips)
      .filter((clip) => !movingClipIds.includes(clip.id))
      .flatMap(({ placedFrame, durationFrames }) => [placedFrame, placedFrame + durationFrames])

    const snapped = snapMovement({
      edges,
      movement,
      targets: [0, comp.durationFrames, getCurrentPreviewFrame(getStore), ...clipEdges],
      threshold: scale.pxToFrames(SNAP_DISTANCE_PX),
    })
    setSnappedFrame(snapped.snappedFrame)
    return snapped.movement
  })

  const clearSnap = useEventCallback(() => setSnappedFrame(null))

  const snapping: Snapping = useMemo(() => ({ snap, clearSnap }), [snap, clearSnap])
  return { snapping, snappedFrame }
}
