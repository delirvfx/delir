import type { ClipId, CompositionId, LayerId } from '@delirvfx/core2/document'
import type { ClipEdge, TimelineView } from '@delirvfx/core2/geometry'
import type { TimelineDrag } from '@delirvfx/core2/host'
import { SelectionArea, type SelectionEvent } from '@viselect/react'
import { Fragment, type MouseEvent, type ReactNode, useMemo, useState } from 'react'
import { delir, delirUI } from '@/domain/delir'
import { changeActiveLayer, changeSelectClip } from '@/domain/Editor/operations'
import { useChildIds } from '@/hooks/useChildIds'
import { usePreviewState } from '@/hooks/usePreviewState'
import { useEventCallback } from '@/utils/hooks'
import { trackMouseDrag } from '@/utils/mouseDrag'
import { ClipDragContext } from './ClipDragContext'
import { Layer } from './Layer'
import type { Snapping } from './useSnapping'

// A click is handled by Layer and Clip, only dragging is a range selection
const SELECTION_FEATURES = { singleTap: { allow: false } }

/** Clips being dragged, and their vertical movement in pixels */
export interface ClipLift {
  clipIds: readonly ClipId[]
  y: number
}

const findLayerIdAt = ({ clientX, clientY }: globalThis.MouseEvent): LayerId | undefined =>
  document.elementsFromPoint(clientX, clientY).find((el): el is HTMLElement => el.matches('[data-timeline-layer]'))
    ?.dataset.layerId

const selectClickedClip = (clipId: ClipId, { shiftKey }: globalThis.MouseEvent) => {
  if (shiftKey) delirUI.selection.toggle([clipId])
  else changeSelectClip([clipId])
}

export const ClipDragMediator = ({
  compositionId,
  view,
  snapping,
  renderBelowLayer,
}: {
  compositionId: CompositionId
  view: TimelineView
  snapping: Snapping
  renderBelowLayer: (layerId: LayerId) => ReactNode
}) => {
  const layerIds = useChildIds('layers', compositionId)
  const { error } = usePreviewState()
  const [lift, setLift] = useState<ClipLift | null>(null)

  const createDrag = (pixels: number, event: globalThis.MouseEvent): TimelineDrag => ({
    view,
    pixels,
    snap: snapping.isEnabled(event),
  })

  const beginClipDrag = useEventCallback((clipId: ClipId, e: MouseEvent) => {
    if (e.button !== 0) return
    const clipIds = delir.timeline.getDraggedClipIds(clipId, delirUI.selection.getClipIds())

    trackMouseDrag(e, {
      onMove: ({ x, y }, event) => {
        const { placements, snappedFrame } = delir.timeline.dragClips(clipIds, createDrag(x, event))
        delir.preview.setOverrides({ placements })
        snapping.showGuide(snappedFrame)
        setLift({ clipIds, y })
      },
      onEnd: ({ x }, event) => {
        const { placements } = delir.timeline.dragClips(clipIds, createDrag(x, event))
        // Found before selecting, because the selection opens rows that shift the layers under the pointer
        const layerId = findLayerIdAt(event)

        delir.transact(() => {
          const { clips } = delir.commands
          clips.setPlacements(placements)
          if (!layerId) return
          if (event.altKey) clips.copyToLayer(clipIds, { baseClipId: clipId, layerId })
          else clips.moveToLayer(clipIds, { baseClipId: clipId, layerId })
        })
        // Overrides keep the layer that a clip was on when they were set.
        // Set them again after moving clips, so that the lists of both layers are notified.
        delir.preview.setOverrides({ placements })
        delir.preview.clearOverrides()
        snapping.showGuide(null)
        setLift(null)

        changeSelectClip(clipIds)
        if (layerId) changeActiveLayer(layerId)
      },
      onClick: (event) => selectClickedClip(clipId, event),
    })
  })

  const beginClipResize = useEventCallback((clipId: ClipId, edge: ClipEdge, e: MouseEvent) => {
    if (e.button !== 0) return
    const clipIds = delir.timeline.getDraggedClipIds(clipId, delirUI.selection.getClipIds())
    const calcDrag = (x: number, event: globalThis.MouseEvent) =>
      delir.timeline.dragClipEdge(clipIds, { baseClipId: clipId, edge }, createDrag(x, event))

    trackMouseDrag(e, {
      onMove: ({ x }, event) => {
        const { placements, snappedFrame } = calcDrag(x, event)
        delir.preview.setOverrides({ placements })
        snapping.showGuide(snappedFrame)
      },
      onEnd: ({ x }, event) => {
        delir.commands.clips.setPlacements(calcDrag(x, event).placements)
        delir.preview.clearOverrides()
        snapping.showGuide(null)
        changeSelectClip(clipIds)
      },
      onClick: (event) => selectClickedClip(clipId, event),
    })
  })

  const handleSelectionBeforeStart = useEventCallback(
    ({ event }: SelectionEvent) => !(event!.target as HTMLElement).closest('[data-clip-id], [data-keyframe-tracks]'),
  )

  const handleSelectionStart = useEventCallback(({ selection }: SelectionEvent) => {
    // `delirUI` owns the selection, so don't carry over the previous range
    selection.clearSelection(true, true)
  })

  const handleSelectionStop = useEventCallback(({ event, store }: SelectionEvent) => {
    const clipIds = store.selected.map((el) => (el as HTMLElement).dataset.clipId!)

    if (event?.shiftKey || event?.metaKey) delirUI.selection.toggle(clipIds)
    else changeSelectClip(clipIds)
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
        {layerIds.map((layerId) => (
          <Fragment key={layerId}>
            <Layer layerId={layerId} view={view} lift={lift} error={error} />
            {renderBelowLayer(layerId)}
          </Fragment>
        ))}
      </SelectionArea>
    </ClipDragContext>
  )
}
