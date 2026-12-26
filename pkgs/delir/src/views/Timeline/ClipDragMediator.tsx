import type * as Delir from '@delirvfx/core'
import { useFleurContext } from '@fleur/react'
import { SelectionArea, type SelectionEvent } from '@viselect/react'
import { Fragment, type MouseEvent, type ReactNode, useMemo, useState } from 'react'
import * as EditorOps from '@/domain/Editor/operations'
import { getSelectedClipIds } from '@/domain/Editor/selectors'
import * as ProjectOps from '@/domain/Project/operations'
import { useEventCallback } from '@/utils/hooks'
import { trackMouseDrag } from '@/utils/mouseDrag'
import type { SpreadType } from '@/utils/Spread'
import { type ClipDrag, ClipDragContext, type ClipEdge } from './ClipDragContext'
import { Layer } from './Layer'
import type { TimelineScale } from './timelineScale'
import type { Snapping } from './useSnapping'

type Clip = SpreadType<Delir.Entity.Clip>

// A click is handled by Layer and Clip, only dragging is a range selection
const SELECTION_FEATURES = { singleTap: { allow: false } }

export const ClipDragMediator = ({
  comp,
  scale,
  snapping,
  renderBelowLayer,
}: {
  comp: SpreadType<Delir.Entity.Composition>
  scale: TimelineScale
  snapping: Snapping
  renderBelowLayer: (layer: Delir.Entity.Layer) => ReactNode
}) => {
  const { executeOperation, getStore } = useFleurContext()
  const [clipDrag, setClipDrag] = useState<ClipDrag | null>(null)

  const findClips = (clipIds: readonly string[]) =>
    comp.layers.flatMap((layer) => layer.clips).filter((clip) => clipIds.includes(clip.id))

  /** The whole selection moves together, unless the grabbed clip is out of it */
  const getMovingClipIds = (clip: Clip) => {
    const selectedClipIds = getSelectedClipIds(getStore)
    return selectedClipIds.includes(clip.id) ? selectedClipIds : [clip.id]
  }

  const commitDrag = ({ clipIds, placedFrames, durationFrames }: ClipDrag) => {
    setClipDrag(null)
    snapping.clearSnap()
    if (placedFrames === 0 && durationFrames === 0) return

    executeOperation(
      ProjectOps.modifyClips,
      findClips(clipIds).map((clip) => ({
        clipId: clip.id,
        patch: {
          placedFrame: clip.placedFrame + placedFrames,
          durationFrames: clip.durationFrames + durationFrames,
        },
      })),
    )
  }

  const dropIntoLayer = (baseClipId: string, clipIds: string[], e: globalThis.MouseEvent) => {
    const destLayerId = document
      .elementsFromPoint(e.clientX, e.clientY)
      .find((el): el is HTMLElement => el.matches('[data-timeline-layer]'))?.dataset.layerId
    if (!destLayerId) return

    if (e.altKey) {
      executeOperation(ProjectOps.copyClipsIntoLayer, { baseClipId, clipIds, destLayerId })
    } else {
      executeOperation(ProjectOps.moveClipToLayer, { baseClipId, clipIds, moveDestLayerId: destLayerId })
    }
    executeOperation(EditorOps.changeActiveLayer, destLayerId)
  }

  const selectClickedClip = (clip: Clip, { shiftKey }: globalThis.MouseEvent) => {
    executeOperation(shiftKey ? EditorOps.addOrRemoveSelectClip : EditorOps.changeSelectClip, { clipIds: [clip.id] })
  }

  const beginClipDrag = useEventCallback((clip: Clip, e: MouseEvent) => {
    if (e.button !== 0) return

    const clipIds = getMovingClipIds(clip)
    const edges = findClips(clipIds).flatMap(({ placedFrame, durationFrames }) => [
      placedFrame,
      placedFrame + durationFrames,
    ])

    trackMouseDrag(e, {
      onMove: ({ x, y }, event) => {
        const movement = snapping.snap({ edges, movement: scale.pxToFrames(x), movingClipIds: clipIds, event })
        setClipDrag({ clipIds, placedFrames: movement, durationFrames: 0, y })
      },
      onEnd: ({ x, y }, event) => {
        const movement = snapping.snap({ edges, movement: scale.pxToFrames(x), movingClipIds: clipIds, event })
        // Selected after dragging, because the selection opens rows that shift the layers under the pointer
        executeOperation(EditorOps.changeSelectClip, { clipIds })
        dropIntoLayer(clip.id, clipIds, event)
        commitDrag({ clipIds, placedFrames: movement, durationFrames: 0, y })
      },
      onClick: (event) => selectClickedClip(clip, event),
    })
  })

  const beginClipResize = useEventCallback((clip: Clip, edge: ClipEdge, e: MouseEvent) => {
    if (e.button !== 0) return

    const clipIds = getMovingClipIds(clip)
    const maxShrink = Math.min(...findClips(clipIds).map(({ durationFrames }) => durationFrames)) - 1
    const edges = [edge === 'head' ? clip.placedFrame : clip.placedFrame + clip.durationFrames]

    const calcDrag = (x: number, event: globalThis.MouseEvent): ClipDrag => {
      const movement = snapping.snap({ edges, movement: scale.pxToFrames(x), movingClipIds: clipIds, event })
      if (edge === 'tail') {
        return { clipIds, placedFrames: 0, durationFrames: Math.max(movement, -maxShrink), y: 0 }
      }

      const placedFrames = Math.min(movement, maxShrink)
      return { clipIds, placedFrames, durationFrames: -placedFrames, y: 0 }
    }

    trackMouseDrag(e, {
      onMove: ({ x }, event) => setClipDrag(calcDrag(x, event)),
      onEnd: ({ x }, event) => {
        executeOperation(EditorOps.changeSelectClip, { clipIds })
        commitDrag(calcDrag(x, event))
      },
      onClick: (event) => selectClickedClip(clip, event),
    })
  })

  const handleSelectionBeforeStart = useEventCallback(
    ({ event }: SelectionEvent) => !(event!.target as HTMLElement).closest('[data-clip-id], [data-keyframe-tracks]'),
  )

  const handleSelectionStart = useEventCallback(({ selection }: SelectionEvent) => {
    // The editor store owns the selection, so don't carry over the previous range
    selection.clearSelection(true, true)
  })

  const handleSelectionStop = useEventCallback(({ event, store }: SelectionEvent) => {
    const clipIds = store.selected.map((el) => (el as HTMLElement).dataset.clipId!)

    executeOperation(event?.shiftKey || event?.metaKey ? EditorOps.addOrRemoveSelectClip : EditorOps.changeSelectClip, {
      clipIds,
    })
  })

  const clipDragHandlers = useMemo(() => ({ beginClipDrag, beginClipResize }), [beginClipDrag, beginClipResize])

  return (
    <ClipDragContext value={clipDragHandlers}>
      <SelectionArea
        className="min-h-full pb-4"
        selectionAreaClass="selection-area"
        selectables="[data-clip-id]"
        features={SELECTION_FEATURES}
        onBeforeStart={handleSelectionBeforeStart}
        onStart={handleSelectionStart}
        onStop={handleSelectionStop}
      >
        {comp.layers.map((layer, idx) => (
          <Fragment key={layer.id}>
            <Layer layer={{ ...layer }} layerIndex={idx} scale={scale} clipDrag={clipDrag} />
            {renderBelowLayer(layer)}
          </Fragment>
        ))}
      </SelectionArea>
    </ClipDragContext>
  )
}
