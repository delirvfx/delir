import type { ClipId, TimelineView } from '@delirvfx/core2'
import { memo, useEffect, useRef } from 'react'
import { Rnd, type RndDragCallback, type RndResizeCallback, type RndResizeStartCallback } from 'react-rnd'
import { ContextMenu } from '@/components/ContextMenu'
import { delir, delirUI } from '@/domain/delir'
import { changeSelectClip, removeSelectedClips, setDragEntity } from '@/domain/Editor/operations'
import { useEntity } from '@/hooks/useEntity'
import { useEventCallback } from '@/utils/hooks'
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

/** Find the layer under the pointer */
const findLayerIdAt = (x: number, y: number): string | null => {
  const layer = document
    .elementsFromPoint(x, y)
    .find((el): el is HTMLElement => el.matches('[data-layer-id][data-timeline-layer]'))
  return layer?.dataset.layerId ?? null
}

export const Clip = memo(
  ({
    clipId,
    view,
    top,
    active,
    hasError,
  }: {
    clipId: ClipId
    view: TimelineView
    top: number
    active: boolean
    hasError: boolean
  }) => {
    const clip = useEntity('clips', clipId)
    const { emitClipDrag, emitClipDragEnd, emitClipResize, emitClipResizeEnd, cancelClipDrag } = useClipDragContext()
    // The position given to Rnd is rounded to frames, so sum up the exact movement of the pointer here
    const dragRef = useRef<{ left: number; top: number; isMoved: boolean } | null>(null)
    const resizeRef = useRef<{ initialWidth: number } | null>(null)

    const left = clip ? delir.timeline.framesToPixels(view, clip.placedFrame) : 0
    const width = clip ? delir.timeline.framesToPixels(view, clip.durationFrames) : 0

    const selectThisClip = () => changeSelectClip([clipId])

    const handleDragStart: RndDragCallback = useEventCallback((e) => {
      dragRef.current = { left, top: 0, isMoved: false }

      // Enable dragging from unselected state.
      // Click with shift-key is expected to raise selection/deselection, so don't clear the selection.
      if (!active && !e.shiftKey) selectThisClip()
    })

    const handleDrag: RndDragCallback = useEventCallback((_, { deltaX, deltaY }) => {
      const drag = dragRef.current!
      if (!drag.isMoved) setDragEntity({ type: 'clip', baseClipId: clipId })

      drag.isMoved = true
      drag.left += deltaX
      drag.top += deltaY
      emitClipDrag({ baseClipId: clipId, left: drag.left, top: drag.top })
    })

    const handleDragStop: RndDragCallback = useEventCallback((e, { deltaX }) => {
      const drag = dragRef.current!
      dragRef.current = null

      if (!drag.isMoved) {
        if (e.shiftKey) delirUI.selection.toggle([clipId])
        else selectThisClip()
        return
      }

      // Delay clearing, because Layer can receive the same event later
      setTimeout(() => setDragEntity(null))
      emitClipDragEnd({
        baseClipId: clipId,
        left: drag.left + deltaX,
        layerId: 'clientX' in e ? findLayerIdAt(e.clientX, e.clientY) : null,
        isCopying: e.altKey,
      })
    })

    const handleResizeStart: RndResizeStartCallback = useEventCallback(() => {
      resizeRef.current = { initialWidth: width }
    })

    const handleResize: RndResizeCallback = useEventCallback((_, __, ___, delta, position) => {
      // Enable resizing from unselected state
      if (!active) selectThisClip()

      emitClipResize({
        baseClipId: clipId,
        left: position.x,
        width: resizeRef.current!.initialWidth + delta.width,
      })
    })

    const handleResizeStop: RndResizeCallback = useEventCallback((_, __, ___, delta, position) => {
      const { initialWidth } = resizeRef.current!
      resizeRef.current = null
      emitClipResizeEnd({ baseClipId: clipId, left: position.x, width: initialWidth + delta.width })
    })

    // The clip can be removed during a drag, such as by undoing
    useEffect(
      () => () => {
        if (!dragRef.current && !resizeRef.current) return
        if (dragRef.current?.isMoved) setDragEntity(null)
        dragRef.current = null
        resizeRef.current = null
        cancelClipDrag()
      },
      [cancelClipDrag],
    )

    if (!clip) return null

    const removeClip = () => {
      if (active) removeSelectedClips()
      else delir.commands.clips.remove(clipId)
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
          onResizeStart={handleResizeStart}
          onResize={handleResize}
          onResizeStop={handleResizeStop}
          tabIndex={-1}
          data-clip-id={clipId}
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
            <span className="ml-0.75 text-media-muted-foreground">#{clipId.substring(0, 4)}</span>
          </ContextMenu.Trigger>
        </Rnd>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item onClick={() => delir.preview.seek(clip.placedFrame)}>
                {t(t.k.contextMenu.seekToHeadOfClip)}
              </ContextMenu.Item>
              <ContextMenu.Item onClick={() => delir.preview.seek(clip.placedFrame + clip.durationFrames)}>
                {t(t.k.contextMenu.seekToTailOfClip)}
              </ContextMenu.Item>
              <ContextMenu.SubmenuRoot>
                <ContextMenu.SubmenuTrigger>{t(t.k.contextMenu.effect)}</ContextMenu.SubmenuTrigger>
                <ContextMenu.Portal>
                  <ContextMenu.Positioner>
                    <ContextMenu.Popup>
                      <EffectPluginItems clipId={clipId} />
                    </ContextMenu.Popup>
                  </ContextMenu.Positioner>
                </ContextMenu.Portal>
              </ContextMenu.SubmenuRoot>
              <ContextMenu.Separator />
              <ContextMenu.Item onClick={removeClip}>{t(t.k.contextMenu.remove)}</ContextMenu.Item>
              <ContextMenu.Separator />
              <LayerMenuItems layerId={clip.layerId} />
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    )
  },
)

/** Items to add an effect. Separated to read the plugins when the menu is opened. */
const EffectPluginItems = ({ clipId }: { clipId: ClipId }) => {
  const plugins = delir.getPlugins()
  if (plugins.length === 0) return <ContextMenu.Item disabled>{t(t.k.contextMenu.pluginUnavailable)}</ContextMenu.Item>

  return plugins.map(({ id, name }) => (
    <ContextMenu.Item key={id} onClick={() => delir.commands.effects.add(clipId, { processor: id })}>
      {name}
    </ContextMenu.Item>
  ))
}
