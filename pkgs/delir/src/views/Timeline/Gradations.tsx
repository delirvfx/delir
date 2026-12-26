import type { TimelineMark, TimelineView } from '@delirvfx/core2'
import { type MouseEvent, useMemo, useState } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import { delir } from '@/domain/delir'
import { usePreviewFrame } from '@/hooks/usePreviewFrame'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'
import t from './Gradations.i18n'

export const Gradations = ({
  marks,
  durationFrames,
  cursorHeight,
  scrollLeft,
  view,
}: {
  marks: readonly TimelineMark[]
  durationFrames: number
  cursorHeight: number
  scrollLeft: number
  view: TimelineView
}) => {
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

  // Memoized because there are many marks, and scrolling doesn't change them
  const markElements = useMemo(
    () =>
      marks.map(({ frame, left }) => (
        <div
          key={frame}
          className={twm(
            'absolute bottom-0 h-2 border-l border-dashed border-foreground pl-0.5 text-[8px] leading-none opacity-20',
            frame % 10 === 0 && 'border-solid opacity-50',
            frame === durationFrames && 'border-solid border-timeline-end',
          )}
          style={{ left }}
        >
          {frame}
        </div>
      )),
    [marks, durationFrames],
  )

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        className="relative h-[30px] w-full flex-none cursor-pointer border-b border-foreground/40"
        onMouseDown={handleSeeking}
        onMouseMove={handleSeeking}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="size-full" style={{ transform: `translateX(-${scrollLeft}px)` }}>
            {markElements}
          </div>
        </div>
        <Cursor view={view} scrollLeft={scrollLeft} height={cursorHeight} />
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Item onClick={() => delir.preview.seek(0)}>{t(t.k.contextMenu.seekToHead)}</ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

/** Line on the shown frame. Separated because it moves on every frame while playing. */
const Cursor = ({ view, scrollLeft, height }: { view: TimelineView; scrollLeft: number; height: number }) => {
  const left = delir.timeline.framesToPixels(view, usePreviewFrame()) - scrollLeft

  return (
    <div
      className={twm(
        'pointer-events-none absolute top-[5px] left-0 z-100 border-l border-foreground opacity-40',
        'before:absolute before:-top-[5px] before:-left-[5.5px] before:border-5 before:border-transparent before:border-t-foreground',
        left < 0 && 'hidden',
      )}
      style={{ height: `calc(100% + ${height}px - 5px)`, transform: `translateX(${left}px)` }}
    />
  )
}
