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
import type { ClipLift } from './ClipDragMediator'
import { LayerMenuItems } from './LayerMenuItems'

interface LayerProps {
  layerId: LayerId
  view: TimelineView
  lift: ClipLift | null
  error: Error | null
}

export const Layer = memo(({ layerId, view, lift, error }: LayerProps) => {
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
    if (editorState.dragEntity) setDragovered(true)
  })

  const handleDragLeave = useEventCallback(() => setDragovered(false))

  const handleDrop = useEventCallback((e: DragEvent<HTMLDivElement>) => {
    const { dragEntity } = editorState
    if (!dragEntity) return

    const left = e.clientX - e.currentTarget.getBoundingClientRect().left
    addClipWithAsset({
      layerId,
      assetId: dragEntity.assetId,
      placedFrame: delir.timeline.pixelsToFrames(view, left),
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

    if (!target.closest('[data-clip-id]')) changeSelectClip([])
    changeActiveLayer(layerId)
  })

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        className={twm(
          'border-b border-foreground/10',
          activeLayerId === layerId && 'bg-foreground/10',
          dragovered && (activeLayerId === layerId ? 'bg-foreground/16' : 'bg-foreground/8'),
        )}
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
        <div className="relative h-6">
          {/* `clipIds` is in order of time. Moving an element restarts its appearing animation,
              so keep the order of elements while clips pass each other. */}
          {clipIds.toSorted().map((clipId) => (
            <Clip
              key={clipId}
              clipId={clipId}
              view={view}
              top={lift?.clipIds.includes(clipId) ? lift.y : 0}
              active={selectedClipIds.includes(clipId)}
              hasError={hasErrorInClip(clipId, error)}
            />
          ))}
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
})
