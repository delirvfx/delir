import { useStore } from '@fleur/react'
import { type MouseEvent, useMemo, useState } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import { getActiveComp } from '@/domain/Editor/selectors'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useEventCallback } from '@/utils/hooks'
import TimePixelConversion, { type MeasurePoint } from '@/utils/TimePixelConversion'
import { twm } from '@/utils/tailwind'
import t from './Gradations.i18n'

export const Gradations = ({
  currentFrame,
  measures,
  previewPlaying,
  cursorHeight,
  scrollLeft,
  scale,
  pxPerSec,
  onSeeked,
}: {
  currentFrame: number
  measures: MeasurePoint[]
  previewPlaying: boolean
  cursorHeight: number
  scrollLeft: number
  scale: number
  pxPerSec: number
  onSeeked: (frame: number) => void
}) => {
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

    if (!activeComposition) return

    onSeeked(
      TimePixelConversion.pixelToFrames({
        pxPerSec,
        framerate: activeComposition.framerate,
        scale,
        pixel: e.clientX - e.currentTarget.getBoundingClientRect().left + scrollLeft,
      }) | 0,
    )
  })

  // Memoized because the cursor moves on every previewed frame
  const measureElements = useMemo(() => {
    if (!activeComposition) return null

    return measures.map((point) => (
      <div
        key={point.index}
        className={twm(
          'absolute bottom-0 h-2 border-l border-dashed border-foreground pl-0.5 text-[8px] leading-none opacity-20',
          point.frameNumber % 10 === 0 && 'border-solid opacity-50',
          point.frameNumber === activeComposition.durationFrames && 'border-solid border-timeline-end',
        )}
        style={{ left: point.left }}
      >
        {point.frameNumber}
      </div>
    ))
  }, [measures, activeComposition])

  const cursorLeft = activeComposition
    ? TimePixelConversion.framesToPixel({
        pxPerSec,
        framerate: activeComposition.framerate,
        durationFrames: previewPlaying && lastRenderState ? lastRenderState.currentFrame : currentFrame,
        scale,
      }) - scrollLeft
    : 0

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        className="relative h-[30px] w-full flex-none cursor-pointer border-b border-foreground/40"
        onMouseDown={handleSeeking}
        onMouseMove={handleSeeking}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="size-full" style={{ transform: `translateX(-${scrollLeft}px)` }}>
            {measureElements}
          </div>
        </div>
        <div
          className={twm(
            'pointer-events-none absolute top-[5px] left-0 z-100 border-l border-foreground opacity-40',
            'before:absolute before:-top-[5px] before:-left-[5.5px] before:border-5 before:border-transparent before:border-t-foreground',
            cursorLeft < 0 && 'hidden',
          )}
          style={{ height: `calc(100% + ${cursorHeight}px - 5px)`, transform: `translateX(${cursorLeft}px)` }}
        />
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Item onClick={() => onSeeked(0)}>{t(t.k.contextMenu.seekToHead)}</ContextMenu.Item>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
