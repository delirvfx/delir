import type * as Delir from '@delirvfx/core'
import { useFleurContext } from '@fleur/react'
import { memo, useRef } from 'react'
import { Rnd, type RndDragCallback, type RndResizeCallback } from 'react-rnd'
import { ContextMenu } from '@/components/ContextMenu'
import * as EditorOps from '@/domain/Editor/operations'
import { getSelectedClipIds } from '@/domain/Editor/selectors'
import * as ProjectOps from '@/domain/Project/operations'
import { useEventCallback } from '@/utils/hooks'
import type { SpreadType } from '@/utils/Spread'
import { twm } from '@/utils/tailwind'
import t from './Clip.i18n'
import { useClipDragContext } from './ClipDragContext'
import { LayerMenuItems } from './LayerMenuItems'

const RENDERER_CLASSES: Record<string, { normal: string; active: string }> = {
  video: { normal: 'bg-media-video', active: 'bg-media-video-active' },
  audio: { normal: 'bg-media-audio', active: 'bg-media-audio-active' },
  text: { normal: 'bg-media-text', active: 'bg-media-text-active' },
  image: { normal: 'bg-media-image', active: 'bg-media-image-active' },
  adjustment: { normal: 'bg-media-adjustment', active: 'bg-media-adjustment-active' },
  p5js: { normal: 'bg-media-p5js', active: 'bg-media-p5js-active' },
  solid: { normal: 'bg-media-solid', active: 'bg-media-solid-active' },
}

export const Clip = memo(
  ({
    clip,
    layerId,
    layerIndex,
    active,
    postEffectPlugins,
    width,
    left,
    top,
    hasError,
  }: {
    clip: SpreadType<Delir.Entity.Clip>
    layerId: string
    layerIndex: number
    top: number
    left: number
    width: number
    active: boolean
    postEffectPlugins: Delir.PluginSupport.Types.PluginSummary[]
    hasError: boolean
  }) => {
    const { executeOperation, getStore } = useFleurContext()
    const { emitClipDrag, emitClipDragEnd, emitClipResize, emitClipResizeEnd } = useClipDragContext()
    const isDragMoved = useRef(false)

    const selectThisClip = () => executeOperation(EditorOps.changeSelectClip, { clipIds: [clip.id] })

    const seekTo = (frame: number) => executeOperation(EditorOps.seekPreviewFrame, { frame })

    const handleDragStart: RndDragCallback = useEventCallback((e) => {
      // When click with shift-key, Expects raise selection/deselection behaviour
      // (Prevent clip selection clearing)
      if (e.shiftKey) return

      // Enable dragging from unselected state
      if (!active) selectThisClip()

      executeOperation(EditorOps.setDragEntity, {
        entity: { type: 'clip', baseClipId: clip.id },
      })
    })

    const handleDrag: RndDragCallback = useEventCallback((_, drag) => {
      if (drag.deltaX !== 0 || drag.deltaY !== 0) isDragMoved.current = true

      emitClipDrag({ nextX: drag.x, nextY: drag.y, originalPlacedFrame: clip.placedFrame })
    })

    const handleDragStop: RndDragCallback = useEventCallback((e, drag) => {
      if (!isDragMoved.current) {
        if (e.shiftKey) executeOperation(EditorOps.addOrRemoveSelectClip, { clipIds: [clip.id] })
        else selectThisClip()
        return
      }

      isDragMoved.current = false

      // Delay clearing for drag handling in Layer component
      setTimeout(() => executeOperation(EditorOps.clearDragEntity))
      emitClipDragEnd({ nextX: drag.x, nextY: drag.y, originalPlacedFrame: clip.placedFrame })
    })

    const handleResize: RndResizeCallback = useEventCallback((_, __, ___, delta, position) => {
      // Enable resizing from unselected state
      if (!active) selectThisClip()

      emitClipResize({ nextX: position.x, originalPlacedFrame: clip.placedFrame, deltaWidth: delta.width })
    })

    const handleResizeStop: RndResizeCallback = useEventCallback((_, __, ___, delta, position) => {
      emitClipResizeEnd({ nextX: position.x, originalPlacedFrame: clip.placedFrame, deltaWidth: delta.width })
    })

    const removeClip = () => {
      executeOperation(ProjectOps.removeClips, { clipIds: active ? getSelectedClipIds(getStore) : [clip.id] })
    }

    const addEffect = (processorId: string) => {
      executeOperation(ProjectOps.addEffectIntoClip, { clipId: clip.id, processorId })
      executeOperation(EditorOps.seekPreviewFrame, {})
    }

    return (
      <ContextMenu.Root>
        <Rnd
          dragAxis="both"
          position={{ x: left, y: 2 + top }}
          size={{ width, height: 'auto' }}
          enableResizing={{ left: true, right: true }}
          onDragStart={handleDragStart}
          onDrag={handleDrag}
          onDragStop={handleDragStop}
          onResize={handleResize}
          onResizeStop={handleResizeStop}
          tabIndex={-1}
          data-clip-id={clip.id}
          dragGrid={[1, 24]}
          style={{ zIndex: active ? 1 : undefined }}
        >
          <ContextMenu.Trigger
            className={twm(
              'relative h-5 origin-left truncate rounded-xs p-1 leading-3 text-media-foreground',
              'transition-[background-color,scale] duration-[100ms,300ms] starting:scale-x-0',
              RENDERER_CLASSES[clip.renderer][active ? 'active' : 'normal'],
            )}
          >
            {hasError && (
              <span className="absolute top-0 left-0 size-2 bg-danger [clip-path:polygon(0_0,100%_0,0_100%)]" />
            )}
            <span>{t(['renderers', clip.renderer])}</span>
            <span className="ml-0.75 text-media-muted-foreground">#{clip.id.substring(0, 4)}</span>
          </ContextMenu.Trigger>
        </Rnd>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item onClick={() => seekTo(clip.placedFrame)}>
                {t(t.k.contextMenu.seekToHeadOfClip)}
              </ContextMenu.Item>
              <ContextMenu.Item onClick={() => seekTo(clip.placedFrame + clip.durationFrames)}>
                {t(t.k.contextMenu.seekToTailOfClip)}
              </ContextMenu.Item>
              <ContextMenu.SubmenuRoot>
                <ContextMenu.SubmenuTrigger>{t(t.k.contextMenu.effect)}</ContextMenu.SubmenuTrigger>
                <ContextMenu.Portal>
                  <ContextMenu.Positioner>
                    <ContextMenu.Popup>
                      {postEffectPlugins.length === 0 && (
                        <ContextMenu.Item disabled>{t(t.k.contextMenu.pluginUnavailable)}</ContextMenu.Item>
                      )}
                      {postEffectPlugins.map(({ id, name }) => (
                        <ContextMenu.Item key={id} onClick={() => addEffect(id)}>
                          {name}
                        </ContextMenu.Item>
                      ))}
                    </ContextMenu.Popup>
                  </ContextMenu.Positioner>
                </ContextMenu.Portal>
              </ContextMenu.SubmenuRoot>
              <ContextMenu.Separator />
              <ContextMenu.Item onClick={removeClip}>{t(t.k.contextMenu.remove)}</ContextMenu.Item>
              <ContextMenu.Separator />
              <LayerMenuItems layerId={layerId} layerIndex={layerIndex} />
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    )
  },
)
