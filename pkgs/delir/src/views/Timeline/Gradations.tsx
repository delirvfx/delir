import type { TimelineView } from '@delirvfx/core2/geometry'
import { type MouseEvent, useMemo, useState } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import { delir } from '@/domain/delir'
import { usePreviewFrame } from '@/hooks/usePreviewFrame'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'

export const Gradations = ({
  durationFrames,
  cursorHeight,
  scrollLeft,
  view,
}: {
  /** Null while no composition is opened */
  durationFrames: number | null
  cursorHeight: number
  scrollLeft: number
  view: TimelineView
}) => {
  const t = useTranslation()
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

    const left = e.clientX - e.currentTarget.getBoundingClientRect().left + scrollLeft
    delir.preview.seek(delir.timeline.pixelsToFrames(view, left))
  })

  const tickElements = useMemo(() => {
    if (durationFrames === null) return null

    return delir.timeline.createRulerTicks(view, durationFrames).map(({ frame, left, label }) => (
      <div
        key={frame}
        className={twm(
          'absolute bottom-0 border-l border-foreground pl-1 text-[10px] leading-none whitespace-nowrap',
          label === null ? 'h-1.5 opacity-20' : 'h-4.5 opacity-60',
        )}
        style={{ left }}
      >
        {label}
      </div>
    ))
  }, [view, durationFrames])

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
            {durationFrames !== null && (
              <div
                className="absolute inset-y-0 w-full border-l border-timeline-end bg-background-dark/70"
                style={{ left: delir.timeline.framesToPixels(view, durationFrames) }}
              />
            )}
          </div>
        </div>
        {durationFrames !== null && <Playhead view={view} scrollLeft={scrollLeft} height={cursorHeight} />}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Item onClick={() => delir.preview.seek(0)}>
              {t('gradations.contextMenu.seekToHead')}
            </ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

/** Separated from the ruler because it moves on every previewed frame */
const Playhead = ({ view, scrollLeft, height }: { view: TimelineView; scrollLeft: number; height: number }) => {
  const left = delir.timeline.framesToPixels(view, usePreviewFrame()) - scrollLeft

  return (
    <div
      className={twm(
        'pointer-events-none absolute top-[5px] left-0 z-100 border-l border-playhead',
        'before:absolute before:-top-[5px] before:-left-[5.5px] before:border-5 before:border-transparent before:border-t-playhead',
        left < 0 && 'hidden',
      )}
      style={{ height: `calc(100% + ${height}px - 5px)`, transform: `translateX(${left}px)` }}
    />
  )
}
