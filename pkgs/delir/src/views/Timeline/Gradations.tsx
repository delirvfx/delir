import { useStore } from '@fleur/react'
import { type MouseEvent, useMemo, useState } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import { getActiveComp } from '@/domain/Editor/selectors'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'
import { buildRulerTicks, type TimelineScale } from './timelineScale'

export const Gradations = ({
  currentFrame,
  previewPlaying,
  cursorHeight,
  scrollLeft,
  scale,
  onSeeked,
}: {
  currentFrame: number
  previewPlaying: boolean
  cursorHeight: number
  scrollLeft: number
  scale: TimelineScale
  onSeeked: (frame: number) => void
}) => {
  const t = useTranslation()
  const { lastRenderState, activeComposition } = useStore((getStore) => ({
    lastRenderState: getStore(RendererStore).getLastRenderState(),
    activeComposition: getActiveComp(getStore),
  }))
  const [dragSeekEnabled, setDragSeekEnabled] = useState(false)

  const handleSeeking = useEventCallback((e: MouseEvent<HTMLDivElement>) => {
    // Accept only "left only" click
    if (e.buttons !== 1) return

    if (e.type === 'mousedown') {
      setDragSeekEnabled(true)
      window.addEventListener('mouseup', () => setDragSeekEnabled(false), { once: true })
    } else if (!dragSeekEnabled) {
      return
    }

    onSeeked(scale.pxToFrames(e.clientX - e.currentTarget.getBoundingClientRect().left + scrollLeft))
  })

  // Memoized because the cursor moves on every previewed frame
  const tickElements = useMemo(() => {
    if (!activeComposition) return null

    return buildRulerTicks(scale, activeComposition.durationFrames).map(({ frame, label }) => (
      <div
        key={frame}
        className={twm(
          'absolute bottom-0 border-l border-foreground pl-1 text-[10px] leading-none whitespace-nowrap',
          label === null ? 'h-1.5 opacity-20' : 'h-4.5 opacity-60',
        )}
        style={{ left: scale.framesToPx(frame) }}
      >
        {label}
      </div>
    ))
  }, [scale, activeComposition?.durationFrames])

  const cursorLeft =
    scale.framesToPx(previewPlaying && lastRenderState ? lastRenderState.currentFrame : currentFrame) - scrollLeft

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        className="relative h-[30px] w-full flex-none cursor-pointer border-b border-foreground/40"
        onMouseDown={handleSeeking}
        onMouseMove={handleSeeking}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="size-full" style={{ transform: `translateX(-${scrollLeft}px)` }}>
            {tickElements}
            {activeComposition && (
              <div
                className="absolute inset-y-0 w-full border-l border-timeline-end bg-background-dark/70"
                style={{ left: scale.framesToPx(activeComposition.durationFrames) }}
              />
            )}
          </div>
        </div>
        <div
          className={twm(
            'pointer-events-none absolute top-[5px] left-0 z-100 border-l border-playhead',
            'before:absolute before:-top-[5px] before:-left-[5.5px] before:border-5 before:border-transparent before:border-t-playhead',
            (!activeComposition || cursorLeft < 0) && 'hidden',
          )}
          style={{ height: `calc(100% + ${cursorHeight}px - 5px)`, transform: `translateX(${cursorLeft}px)` }}
        />
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Item onClick={() => onSeeked(0)}>{t('gradations.contextMenu.seekToHead')}</ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
