import type * as Delir from '@delirvfx/core'
import { useFleurContext, useStore } from '@fleur/react'
import { type DragEvent, type MouseEvent, useMemo, useState } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import EditorStore from '@/domain/Editor/EditorStore'
import * as EditorOps from '@/domain/Editor/operations'
import { getActiveLayerId, getSelectedClipIds } from '@/domain/Editor/selectors'
import * as ProjectOps from '@/domain/Project/operations'
import { hasErrorInClip } from '@/domain/Renderer/models'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useEventCallback } from '@/utils/hooks'
import type { SpreadType } from '@/utils/Spread'
import TimePixelConversion from '@/utils/TimePixelConversion'
import { twm } from '@/utils/tailwind'
import { GlobalEvent, GlobalEvents } from '../AppView/GlobalEvents'
import { Clip } from './Clip'
import { LayerMenuItems } from './LayerMenuItems'

export const Layer = ({
  layer,
  layerIndex,
  framerate,
  pxPerSec,
  scale,
  clipOffset,
  scrollWidth,
}: {
  layer: SpreadType<Delir.Entity.Layer>
  layerIndex: number
  framerate: number
  pxPerSec: number
  scale: number
  clipOffset: { x: number; y: number; width: number }
  scrollWidth: number
}) => {
  const [dragovered, setDragovered] = useState(false)
  const { executeOperation, getStore } = useFleurContext()

  const { selectedClipIds, activeLayerId, postEffectPlugins, userCodeException } = useStore((getStore) => ({
    activeLayerId: getActiveLayerId(getStore),
    selectedClipIds: getSelectedClipIds(getStore),
    postEffectPlugins: getStore(RendererStore).getPostEffectPlugins(),
    userCodeException: getStore(RendererStore).getUserCodeException(),
  }))

  // The store returns a new array every time, which defeats memoization of Clip
  const postEffectPluginsMemo = useMemo(() => postEffectPlugins, [postEffectPlugins.length])

  const framesToPixel = (durationFrames: number) =>
    TimePixelConversion.framesToPixel({ pxPerSec, framerate, scale, durationFrames })

  const handleGlobalPaste = useEventCallback(() => {
    executeOperation(EditorOps.pasteClipIntoLayer, { layerId: layer.id })
  })

  const handleFocus = useEventCallback(() => {
    GlobalEvents.on(GlobalEvent.pasteViaApplicationMenu, handleGlobalPaste)
  })

  const handleBlur = useEventCallback(() => {
    GlobalEvents.off(GlobalEvent.pasteViaApplicationMenu, handleGlobalPaste)
  })

  const handleDragOver = useEventCallback(() => {
    if (getStore(EditorStore).dragEntity?.type === 'asset') setDragovered(true)
  })

  const handleDragLeave = useEventCallback(() => {
    if (getStore(EditorStore).dragEntity?.type === 'asset') setDragovered(false)
  })

  const handleDrop = useEventCallback((e: DragEvent<HTMLDivElement>) => {
    const { dragEntity } = getStore(EditorStore)
    if (dragEntity?.type !== 'asset') return

    executeOperation(ProjectOps.addClipWithAsset, {
      targetLayerId: layer.id,
      assetId: dragEntity.asset.id,
      placedFrame: TimePixelConversion.pixelToFrames({
        pxPerSec,
        framerate,
        // `layerX` is missing in the type definition because it is non-standard
        pixel: (e.nativeEvent as unknown as { layerX: number }).layerX,
        scale,
      }),
    })
    executeOperation(EditorOps.clearDragEntity)
    setDragovered(false)

    e.preventDefault()
    e.stopPropagation()
  })

  const dropDraggingClips = (e: MouseEvent<HTMLDivElement>) => {
    const { dragEntity } = getStore(EditorStore)
    if (dragEntity?.type !== 'clip') return

    const droppedLayer = document
      .elementsFromPoint(e.clientX, e.clientY)
      .find((el): el is HTMLElement => el.matches('[data-layer-id][data-timeline-layer]'))
    if (!droppedLayer) return

    const destLayerId = droppedLayer.dataset.layerId!
    const { baseClipId } = dragEntity
    const clipIds = getSelectedClipIds(getStore)

    if (e.altKey) {
      executeOperation(ProjectOps.copyClipsIntoLayer, { baseClipId, clipIds, destLayerId })
    } else {
      executeOperation(ProjectOps.moveClipToLayer, { baseClipId, clipIds, moveDestLayerId: destLayerId })
    }

    executeOperation(EditorOps.changeActiveLayer, destLayerId)
    executeOperation(EditorOps.clearDragEntity)
  }

  const handleMouseUp = useEventCallback((e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as Element
    // Events on the context menu of clips also reach here, because React propagates them through portals
    if (!e.currentTarget.contains(target)) return

    dropDraggingClips(e)

    if (!target.closest('[data-clip-id]')) executeOperation(EditorOps.changeSelectClip, { clipIds: [] })
    executeOperation(EditorOps.changeActiveLayer, layer.id)
  })

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        className={twm(
          'min-w-full border-b border-foreground/10',
          activeLayerId === layer.id && 'bg-foreground/10',
          dragovered && (activeLayerId === layer.id ? 'bg-foreground/16' : 'bg-foreground/8'),
        )}
        style={{ width: scrollWidth }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onMouseUp={handleMouseUp}
        onFocus={handleFocus}
        onBlur={handleBlur}
        tabIndex={-1}
        data-layer-id={layer.id}
        data-timeline-layer
      >
        <div className="relative h-6 py-0.5 pl-1">
          {layer.clips.map((clip) => {
            const active = selectedClipIds.includes(clip.id)
            const width = framesToPixel(clip.durationFrames | 0)
            const left = framesToPixel(clip.placedFrame | 0)

            return (
              <Clip
                key={clip.id}
                clip={clip}
                layerId={layer.id}
                layerIndex={layerIndex}
                width={active ? width + clipOffset.width : width}
                top={active ? clipOffset.y : 0}
                left={active ? left + clipOffset.x : left}
                active={active}
                postEffectPlugins={postEffectPluginsMemo}
                hasError={hasErrorInClip(clip, userCodeException)}
              />
            )
          })}
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <LayerMenuItems layerId={layer.id} layerIndex={layerIndex} />
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
