import type { LayerId, TimelineView } from '@delirvfx/core2'
import { type DragEvent, type MouseEvent, memo, useState } from 'react'
import { useSnapshot } from 'valtio'
import { ContextMenu } from '@/components/ContextMenu'
import { delir } from '@/domain/delir'
import { editorState } from '@/domain/Editor/editorState'
import { changeActiveLayer, changeSelectClip, pasteClipsIntoLayer, setDragEntity } from '@/domain/Editor/operations'
import { addClipWithAsset } from '@/domain/Project/operations'
import { hasErrorInClip } from '@/domain/Renderer/models'
import { useChildIds } from '@/hooks/useChildIds'
import { useSelectedClipIds } from '@/hooks/useSelectedClipIds'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'
import { GlobalEvent, GlobalEvents } from '../AppView/GlobalEvents'
import { Clip } from './Clip'
import { LayerMenuItems } from './LayerMenuItems'

export const Layer = memo(
  ({
    layerId,
    view,
    selectedClipTop,
    scrollWidth,
    error,
  }: {
    layerId: LayerId
    view: TimelineView
    /** How far the selected clips are dragged vertically, in pixels */
    selectedClipTop: number
    scrollWidth: number
    error: Error | null
  }) => {
    const [dragovered, setDragovered] = useState(false)
    const clipIds = useChildIds('clips', layerId)
    const selectedClipIds = useSelectedClipIds()
    const { activeLayerId } = useSnapshot(editorState)

    const handleGlobalPaste = useEventCallback(() => pasteClipsIntoLayer(layerId))

    const handleFocus = useEventCallback(() => {
      GlobalEvents.on(GlobalEvent.pasteViaApplicationMenu, handleGlobalPaste)
    })

    const handleBlur = useEventCallback(() => {
      GlobalEvents.off(GlobalEvent.pasteViaApplicationMenu, handleGlobalPaste)
    })

    const handleDragOver = useEventCallback(() => {
      if (editorState.dragEntity?.type === 'asset') setDragovered(true)
    })

    const handleDragLeave = useEventCallback(() => {
      if (editorState.dragEntity?.type === 'asset') setDragovered(false)
    })

    const handleDrop = useEventCallback((e: DragEvent<HTMLDivElement>) => {
      const { dragEntity } = editorState
      if (dragEntity?.type !== 'asset') return

      addClipWithAsset({
        layerId,
        assetId: dragEntity.assetId,
        // `layerX` is missing in the type definition because it is non-standard
        placedFrame: delir.timeline.pixelsToFrames(view, (e.nativeEvent as unknown as { layerX: number }).layerX),
      })
      setDragEntity(null)
      setDragovered(false)

      e.preventDefault()
      e.stopPropagation()
    })

    const handleMouseUp = useEventCallback((e: MouseEvent<HTMLDivElement>) => {
      const target = e.target as Element
      // Events on the context menu of clips also reach here, because React propagates them through portals
      if (!e.currentTarget.contains(target)) return
      // The end of dragging clips is handled by Clip
      if (editorState.dragEntity?.type === 'clip') return

      if (!target.closest('[data-clip-id]')) changeSelectClip([])
      changeActiveLayer(layerId)
    })

    return (
      <ContextMenu.Root>
        <ContextMenu.Trigger
          className={twm(
            'min-w-full border-b border-foreground/10',
            activeLayerId === layerId && 'bg-foreground/10',
            dragovered && (activeLayerId === layerId ? 'bg-foreground/16' : 'bg-foreground/8'),
          )}
          style={{ width: scrollWidth }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onMouseUp={handleMouseUp}
          onFocus={handleFocus}
          onBlur={handleBlur}
          tabIndex={-1}
          data-layer-id={layerId}
          data-timeline-layer
        >
          <div className="relative h-6 py-0.5 pl-1">
            {/* `clipIds` is in order of time. Moving an element restarts its appearing animation,
                so keep the order of elements while clips pass each other. */}
            {clipIds.toSorted().map((clipId) => {
              const active = selectedClipIds.includes(clipId)

              return (
                <Clip
                  key={clipId}
                  clipId={clipId}
                  view={view}
                  top={active ? selectedClipTop : 0}
                  active={active}
                  hasError={hasErrorInClip(clipId, error)}
                />
              )
            })}
          </div>
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <LayerMenuItems layerId={layerId} />
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    )
  },
)
