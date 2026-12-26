import type { ClipId } from '@delirvfx/core2/document'
import type { TimelineView } from '@delirvfx/core2/geometry'
import { memo } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import { delir } from '@/domain/delir'
import { removeSelectedClips } from '@/domain/Editor/operations'
import { useEntity } from '@/hooks/useEntity'
import { useTranslation } from '@/locales'
import { twm } from '@/utils/tailwind'
import { useClipDragContext } from './ClipDragContext'
import { ClipMediaPreview } from './ClipMediaPreview'
import { CLIP_APPEARANCES, useClipTitle } from './clipAppearance'
import { LayerMenuItems } from './LayerMenuItems'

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
    /** How far the clip is shown from its own layer, in pixels */
    top: number
    active: boolean
    hasError: boolean
  }) => {
    const t = useTranslation()
    const clip = useEntity('clips', clipId)
    const title = useClipTitle(clipId)
    const { beginClipDrag, beginClipResize } = useClipDragContext()
    if (!clip) return null

    const { placedFrame, durationFrames, layerId } = clip
    const appearance = CLIP_APPEARANCES[clip.renderer]
    const hasMedia = clip.renderer === 'audio' || clip.renderer === 'video'
    const left = delir.timeline.framesToPixels(view, placedFrame)
    const width = delir.timeline.framesToPixels(view, durationFrames)

    const removeClip = () => {
      if (active) removeSelectedClips()
      else delir.commands.clips.remove(clipId)
    }

    return (
      <ContextMenu.Root>
        <div
          className={twm('absolute top-0.5 min-w-0.5', hasMedia ? 'h-11' : 'h-5', (active || top !== 0) && 'z-1')}
          style={{ left, width, transform: top === 0 ? undefined : `translateY(${top}px)` }}
          onMouseDown={(e) => beginClipDrag(clipId, e)}
          tabIndex={-1}
          data-clip-id={clipId}
        >
          <ContextMenu.Trigger
            className={twm(
              'relative flex size-full origin-left flex-col overflow-hidden rounded-xs text-media-foreground',
              'transition-[background-color,scale] duration-[100ms,300ms] starting:scale-x-0',
              active ? appearance.active : appearance.normal,
            )}
            title={title}
          >
            {hasError && (
              <span className="absolute top-0 left-0 size-2 bg-danger [clip-path:polygon(0_0,100%_0,0_100%)]" />
            )}
            <div className={twm('flex flex-none items-center gap-1 px-1.5', hasMedia ? 'h-4' : 'h-5')}>
              <appearance.icon size={11} className="flex-none opacity-70" />
              <span className="truncate">{title}</span>
            </div>
            {hasMedia && (
              <div className="relative min-h-0 flex-1">
                <ClipMediaPreview
                  clipId={clipId}
                  view={view}
                  placedFrame={placedFrame}
                  durationFrames={durationFrames}
                />
              </div>
            )}
          </ContextMenu.Trigger>
          {(['head', 'tail'] as const).map((edge) => (
            <span
              key={edge}
              className={twm('absolute inset-y-0 w-1.5 cursor-ew-resize', edge === 'head' ? 'left-0' : 'right-0')}
              onMouseDown={(e) => {
                e.stopPropagation()
                beginClipResize(clipId, edge, e)
              }}
            />
          ))}
        </div>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item onClick={() => delir.preview.seek(placedFrame)}>
                {t('clip.contextMenu.seekToHeadOfClip')}
              </ContextMenu.Item>
              <ContextMenu.Item onClick={() => delir.preview.seek(placedFrame + durationFrames)}>
                {t('clip.contextMenu.seekToTailOfClip')}
              </ContextMenu.Item>
              <ContextMenu.SubmenuRoot>
                <ContextMenu.SubmenuTrigger>{t('clip.contextMenu.effect')}</ContextMenu.SubmenuTrigger>
                <ContextMenu.Portal>
                  <ContextMenu.Positioner>
                    <ContextMenu.Popup>
                      <EffectPluginItems clipId={clipId} />
                    </ContextMenu.Popup>
                  </ContextMenu.Positioner>
                </ContextMenu.Portal>
              </ContextMenu.SubmenuRoot>
              <ContextMenu.Item onClick={removeClip}>{t('clip.contextMenu.remove')}</ContextMenu.Item>
              <ContextMenu.Separator />
              <LayerMenuItems layerId={layerId} />
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    )
  },
)

/** Items to add an effect. Separated to read the plugins when the menu is opened. */
const EffectPluginItems = ({ clipId }: { clipId: ClipId }) => {
  const t = useTranslation()
  const plugins = delir.getPlugins()
  if (plugins.length === 0)
    return <ContextMenu.Item disabled>{t('clip.contextMenu.pluginUnavailable')}</ContextMenu.Item>

  return plugins.map(({ id, name }) => (
    <ContextMenu.Item key={id} onClick={() => delir.commands.effects.add(clipId, { processor: id })}>
      {name}
    </ContextMenu.Item>
  ))
}
