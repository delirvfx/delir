import type * as Delir from '@delirvfx/core'
import { useFleurContext } from '@fleur/react'
import { memo } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import * as EditorOps from '@/domain/Editor/operations'
import { getSelectedClipIds } from '@/domain/Editor/selectors'
import * as ProjectOps from '@/domain/Project/operations'
import { useTranslation } from '@/locales'
import type { SpreadType } from '@/utils/Spread'
import { twm } from '@/utils/tailwind'
import { useClipDragContext } from './ClipDragContext'
import { CLIP_APPEARANCES } from './clipAppearance'
import { LayerMenuItems } from './LayerMenuItems'

export const Clip = memo(
  ({
    clip,
    title,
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
    title: string
    layerId: string
    layerIndex: number
    top: number
    left: number
    width: number
    active: boolean
    postEffectPlugins: Delir.PluginSupport.Types.PluginSummary[]
    hasError: boolean
  }) => {
    const t = useTranslation()
    const { executeOperation, getStore } = useFleurContext()
    const { beginClipDrag, beginClipResize } = useClipDragContext()
    const appearance = CLIP_APPEARANCES[clip.renderer]

    const seekTo = (frame: number) => executeOperation(EditorOps.seekPreviewFrame, { frame })

    const removeClip = () => {
      executeOperation(ProjectOps.removeClips, { clipIds: active ? getSelectedClipIds(getStore) : [clip.id] })
    }

    const addEffect = (processorId: string) => {
      executeOperation(ProjectOps.addEffectIntoClip, { clipId: clip.id, processorId })
      executeOperation(EditorOps.seekPreviewFrame, {})
    }

    return (
      <ContextMenu.Root>
        <div
          className={twm('absolute top-0.5 h-5 min-w-0.5', active && 'z-1')}
          style={{ left, width, transform: top === 0 ? undefined : `translateY(${top}px)` }}
          onMouseDown={(e) => beginClipDrag(clip, e)}
          tabIndex={-1}
          data-clip-id={clip.id}
        >
          <ContextMenu.Trigger
            className={twm(
              'relative flex size-full origin-left items-center gap-1 overflow-hidden rounded-xs px-1.5 text-media-foreground',
              'transition-[background-color,scale] duration-[100ms,300ms] starting:scale-x-0',
              active ? appearance.active : appearance.normal,
            )}
            title={title}
          >
            {hasError && (
              <span className="absolute top-0 left-0 size-2 bg-danger [clip-path:polygon(0_0,100%_0,0_100%)]" />
            )}
            <appearance.icon size={11} className="flex-none opacity-70" />
            <span className="truncate">{title}</span>
          </ContextMenu.Trigger>
          {(['head', 'tail'] as const).map((edge) => (
            <span
              key={edge}
              className={twm('absolute inset-y-0 w-1.5 cursor-ew-resize', edge === 'head' ? 'left-0' : 'right-0')}
              onMouseDown={(e) => {
                e.stopPropagation()
                beginClipResize(clip, edge, e)
              }}
            />
          ))}
        </div>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item onClick={() => seekTo(clip.placedFrame)}>
                {t('clip.contextMenu.seekToHeadOfClip')}
              </ContextMenu.Item>
              <ContextMenu.Item onClick={() => seekTo(clip.placedFrame + clip.durationFrames)}>
                {t('clip.contextMenu.seekToTailOfClip')}
              </ContextMenu.Item>
              <ContextMenu.SubmenuRoot>
                <ContextMenu.SubmenuTrigger>{t('clip.contextMenu.effect')}</ContextMenu.SubmenuTrigger>
                <ContextMenu.Portal>
                  <ContextMenu.Positioner>
                    <ContextMenu.Popup>
                      {postEffectPlugins.length === 0 && (
                        <ContextMenu.Item disabled>{t('clip.contextMenu.pluginUnavailable')}</ContextMenu.Item>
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
              <ContextMenu.Item onClick={removeClip}>{t('clip.contextMenu.remove')}</ContextMenu.Item>
              <ContextMenu.Separator />
              <LayerMenuItems layerId={layerId} layerIndex={layerIndex} />
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    )
  },
)
