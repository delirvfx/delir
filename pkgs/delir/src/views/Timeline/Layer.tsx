import type * as Delir from '@delirvfx/core'
import { useFleurContext, useStore } from '@fleur/react'
import { type DragEvent, type MouseEvent, useMemo, useState } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import EditorStore from '@/domain/Editor/EditorStore'
import * as EditorOps from '@/domain/Editor/operations'
import { getActiveLayerId, getSelectedClipIds } from '@/domain/Editor/selectors'
import * as ProjectOps from '@/domain/Project/operations'
import { getProject } from '@/domain/Project/selectors'
import { hasErrorInClip } from '@/domain/Renderer/models'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import type { SpreadType } from '@/utils/Spread'
import { twm } from '@/utils/tailwind'
import { GlobalEvent, GlobalEvents } from '../AppView/GlobalEvents'
import { Clip } from './Clip'
import type { ClipDrag } from './ClipDragContext'
import { getClipTitle } from './clipAppearance'
import { LayerMenuItems } from './LayerMenuItems'
import type { TimelineScale } from './timelineScale'

export const Layer = ({
  layer,
  layerIndex,
  scale,
  clipDrag,
}: {
  layer: SpreadType<Delir.Entity.Layer>
  layerIndex: number
  scale: TimelineScale
  clipDrag: ClipDrag | null
}) => {
  const t = useTranslation()
  const [dragovered, setDragovered] = useState(false)
  const { executeOperation, getStore } = useFleurContext()

  const { selectedClipIds, activeLayerId, postEffectPlugins, userCodeException, project } = useStore((getStore) => ({
    activeLayerId: getActiveLayerId(getStore),
    selectedClipIds: getSelectedClipIds(getStore),
    postEffectPlugins: getStore(RendererStore).getPostEffectPlugins(),
    userCodeException: getStore(RendererStore).getUserCodeException(),
    project: getProject(getStore),
  }))

  // The store returns a new array every time, which defeats memoization of Clip
  const postEffectPluginsMemo = useMemo(() => postEffectPlugins, [postEffectPlugins.length])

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
      placedFrame: scale.pxToFrames(e.clientX - e.currentTarget.getBoundingClientRect().left),
    })
    executeOperation(EditorOps.clearDragEntity)
    setDragovered(false)

    e.preventDefault()
    e.stopPropagation()
  })

  const handleMouseUp = useEventCallback((e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as Element
    // Events on the context menu of clips also reach here, because React propagates them through portals
    if (!e.currentTarget.contains(target)) return

    if (!target.closest('[data-clip-id]')) executeOperation(EditorOps.changeSelectClip, { clipIds: [] })
    executeOperation(EditorOps.changeActiveLayer, layer.id)
  })

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        className={twm(
          'border-b border-foreground/10',
          activeLayerId === layer.id && 'bg-foreground/10',
          dragovered && (activeLayerId === layer.id ? 'bg-foreground/16' : 'bg-foreground/8'),
        )}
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
        <div className="relative h-6">
          {layer.clips.map((clip) => {
            const drag = clipDrag?.clipIds.includes(clip.id) ? clipDrag : null

            return (
              <Clip
                key={clip.id}
                clip={clip}
                title={getClipTitle(clip, project) ?? t(`layer.renderers.${clip.renderer}`)}
                layerId={layer.id}
                layerIndex={layerIndex}
                width={scale.framesToPx(clip.durationFrames + (drag?.durationFrames ?? 0))}
                top={drag?.y ?? 0}
                left={scale.framesToPx(clip.placedFrame + (drag?.placedFrames ?? 0))}
                active={selectedClipIds.includes(clip.id)}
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
