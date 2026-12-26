import type * as Delir from '@delirvfx/core'
import { useFleurContext } from '@fleur/react'
import { SelectionArea, type SelectionEvent } from '@viselect/react'
import { useMemo, useState } from 'react'
import * as EditorOps from '@/domain/Editor/operations'
import { getSelectedClips } from '@/domain/Editor/selectors'
import * as ProjectOps from '@/domain/Project/operations'
import { useEventCallback } from '@/utils/hooks'
import type { SpreadType } from '@/utils/Spread'
import TimePixelConversion from '@/utils/TimePixelConversion'
import { ClipDragContext, type EmitClipDragHandler, type EmitClipResizeHandler } from './ClipDragContext'
import { PX_PER_SEC } from './constants'
import { Layer } from './Layer'

const NO_OFFSET = { x: 0, y: 0, width: 0 }

// A click is handled by Layer and Clip, only dragging is a range selection
const SELECTION_FEATURES = { singleTap: { allow: false } }

export const ClipDragMediator = ({
  comp,
  scale,
  scrollWidth,
}: {
  comp: SpreadType<Delir.Entity.Composition>
  scale: number
  scrollWidth: number
}) => {
  const { executeOperation, getStore } = useFleurContext()
  const [clipDragOffset, setClipDragOffset] = useState(NO_OFFSET)

  const { framerate } = comp
  const convertOption = { pxPerSec: PX_PER_SEC, framerate, scale }

  const calcMovementFrame = (nextPx: number, originalFrameLength: number) =>
    TimePixelConversion.pixelToFrames({ ...convertOption, pixel: nextPx }) - originalFrameLength

  const framesToPixel = (durationFrames: number) =>
    TimePixelConversion.framesToPixel({ ...convertOption, durationFrames })

  const handleClipDrag: EmitClipDragHandler = useEventCallback(({ nextX, nextY, originalPlacedFrame }) => {
    setClipDragOffset({ x: framesToPixel(calcMovementFrame(nextX, originalPlacedFrame)), y: nextY, width: 0 })
  })

  const handleClipDragEnd: EmitClipDragHandler = useEventCallback(({ nextX, originalPlacedFrame }) => {
    const movementFrame = calcMovementFrame(nextX, originalPlacedFrame)

    executeOperation(
      ProjectOps.modifyClips,
      getSelectedClips(getStore).map((clip) => ({
        clipId: clip.id,
        patch: { placedFrame: clip.placedFrame + movementFrame },
      })),
    )
    setClipDragOffset(NO_OFFSET)
  })

  const handleClipResize: EmitClipResizeHandler = useEventCallback(({ nextX, originalPlacedFrame, deltaWidth }) => {
    setClipDragOffset({
      x: framesToPixel(calcMovementFrame(nextX, originalPlacedFrame)),
      y: 0,
      width: framesToPixel(calcMovementFrame(deltaWidth, 0)),
    })
  })

  const handleClipResizeEnd: EmitClipResizeHandler = useEventCallback(({ nextX, originalPlacedFrame, deltaWidth }) => {
    const sizingFrame = calcMovementFrame(deltaWidth, 0)
    const movementFrame = calcMovementFrame(nextX, originalPlacedFrame)

    executeOperation(
      ProjectOps.modifyClips,
      getSelectedClips(getStore).map((clip) => ({
        clipId: clip.id,
        patch: {
          placedFrame: clip.placedFrame + movementFrame,
          durationFrames: clip.durationFrames + sizingFrame,
        },
      })),
    )
    setClipDragOffset(NO_OFFSET)
  })

  const handleSelectionBeforeStart = useEventCallback(
    ({ event }: SelectionEvent) => !(event!.target as HTMLElement).closest('[data-clip-id]'),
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

  const clipDragHandlers = useMemo(
    () => ({
      emitClipDrag: handleClipDrag,
      emitClipDragEnd: handleClipDragEnd,
      emitClipResize: handleClipResize,
      emitClipResizeEnd: handleClipResizeEnd,
    }),
    [handleClipDrag, handleClipDragEnd, handleClipResize, handleClipResizeEnd],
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
        {comp.layers.map((layer, idx) => (
          <Layer
            key={layer.id}
            layer={{ ...layer }}
            layerIndex={idx}
            framerate={framerate}
            pxPerSec={PX_PER_SEC}
            scale={scale}
            clipOffset={clipDragOffset}
            scrollWidth={scrollWidth}
          />
        ))}
      </SelectionArea>
    </ClipDragContext>
  )
}
