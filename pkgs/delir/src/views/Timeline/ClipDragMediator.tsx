import type { ClipId, ClipPlacement, CompositionId, TimelineView } from '@delirvfx/core2'
import { SelectionArea, type SelectionEvent } from '@viselect/react'
import { type ContextType, useMemo, useState } from 'react'
import { delir, delirUI } from '@/domain/delir'
import { changeActiveLayer, changeSelectClip } from '@/domain/Editor/operations'
import { useChildIds } from '@/hooks/useChildIds'
import { usePreviewState } from '@/hooks/usePreviewState'
import { useEventCallback } from '@/utils/hooks'
import { ClipDragContext } from './ClipDragContext'
import { Layer } from './Layer'

type ClipDragHandlers = ContextType<typeof ClipDragContext>

// A click is handled by Layer and Clip, only dragging is a range selection
const SELECTION_FEATURES = { singleTap: { allow: false } }

/** Get the clips edited together with the base clip */
const getEditedClipIds = (baseClipId: ClipId): readonly ClipId[] => {
  const selectedClipIds = delirUI.selection.getClipIds()
  return selectedClipIds.includes(baseClipId) ? selectedClipIds : [baseClipId]
}

const finishPreviewing = (placements: readonly ClipPlacement[]) => {
  // Overrides keep the layer that a clip was on when they were set.
  // Set them again after moving clips, so that the lists of both layers are notified.
  delir.preview.setOverrides({ placements })
  delir.preview.clearOverrides()
}

export const ClipDragMediator = ({
  compositionId,
  view,
  scrollWidth,
}: {
  compositionId: CompositionId
  view: TimelineView
  scrollWidth: number
}) => {
  const layerIds = useChildIds('layers', compositionId)
  const { error } = usePreviewState()
  const [dragTop, setDragTop] = useState(0)

  const emitClipDrag: ClipDragHandlers['emitClipDrag'] = useEventCallback(({ baseClipId, left, top }) => {
    delir.preview.setOverrides({
      placements: delir.timeline.moveClips(view, getEditedClipIds(baseClipId), { baseClipId, left }),
    })
    setDragTop(top)
  })

  const emitClipDragEnd: ClipDragHandlers['emitClipDragEnd'] = useEventCallback(
    ({ baseClipId, left, layerId, isCopying }) => {
      const clipIds = getEditedClipIds(baseClipId)
      const placements = delir.timeline.moveClips(view, clipIds, { baseClipId, left })

      delir.transact(() => {
        const { clips } = delir.commands
        clips.setPlacements(placements)
        if (!layerId) return
        if (isCopying) clips.copyToLayer(clipIds, { baseClipId, layerId })
        else clips.moveToLayer(clipIds, { baseClipId, layerId })
      })
      finishPreviewing(placements)
      setDragTop(0)
      if (layerId) changeActiveLayer(layerId)
    },
  )

  const emitClipResize: ClipDragHandlers['emitClipResize'] = useEventCallback(({ baseClipId, left, width }) => {
    delir.preview.setOverrides({
      placements: delir.timeline.resizeClips(view, getEditedClipIds(baseClipId), { baseClipId, left, width }),
    })
  })

  const emitClipResizeEnd: ClipDragHandlers['emitClipResizeEnd'] = useEventCallback(({ baseClipId, left, width }) => {
    delir.commands.clips.setPlacements(
      delir.timeline.resizeClips(view, getEditedClipIds(baseClipId), { baseClipId, left, width }),
    )
    delir.preview.clearOverrides()
  })

  const cancelClipDrag = useEventCallback(() => {
    delir.preview.clearOverrides()
    setDragTop(0)
  })

  const handleSelectionBeforeStart = useEventCallback(
    ({ event }: SelectionEvent) => !(event!.target as HTMLElement).closest('[data-clip-id]'),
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

  const clipDragHandlers = useMemo(
    () => ({ emitClipDrag, emitClipDragEnd, emitClipResize, emitClipResizeEnd, cancelClipDrag }),
    [emitClipDrag, emitClipDragEnd, emitClipResize, emitClipResizeEnd, cancelClipDrag],
  )

  return (
    <ClipDragContext value={clipDragHandlers}>
      <SelectionArea
        className="flex-1 pb-4"
        selectionAreaClass="selection-area"
        selectables="[data-clip-id]"
        features={SELECTION_FEATURES}
        onBeforeStart={handleSelectionBeforeStart}
        onStart={handleSelectionStart}
        onStop={handleSelectionStop}
      >
        {layerIds.map((layerId) => (
          <Layer
            key={layerId}
            layerId={layerId}
            view={view}
            selectedClipTop={dragTop}
            scrollWidth={scrollWidth}
            error={error}
          />
        ))}
      </SelectionArea>
    </ClipDragContext>
  )
}
