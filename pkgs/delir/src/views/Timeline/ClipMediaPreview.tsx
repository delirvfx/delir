import type { ClipId } from '@delirvfx/core2/document'
import type { TimelineView } from '@delirvfx/core2/geometry'
import type { ClipRange } from '@delirvfx/core2/host'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { delir } from '@/domain/delir'
import { useEventCallback } from '@/utils/hooks'

/** Waveform or frames of the media that the clip plays */
export const ClipMediaPreview = ({
  clipId,
  view,
  placedFrame,
  durationFrames,
}: {
  clipId: ClipId
  view: TimelineView
  placedFrame: number
  durationFrames: number
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Only the part on the screen is drawn, because the whole clip can be wider than the limit of canvases
  const draw = useEventCallback(() => {
    const canvas = canvasRef.current
    const container = canvas?.closest('[data-timeline-scroll]')
    if (!canvas || !container) return

    const { framesToPixels } = delir.timeline
    const visibleLeft = container.scrollLeft - framesToPixels(view, placedFrame)
    const left = Math.floor(Math.max(0, visibleLeft))
    const right = Math.ceil(Math.min(framesToPixels(view, durationFrames), visibleLeft + container.clientWidth))
    const width = Math.max(0, right - left)
    const height = canvas.parentElement!.clientHeight

    const { devicePixelRatio } = window
    canvas.width = Math.round(width * devicePixelRatio)
    canvas.height = Math.round(height * devicePixelRatio)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    canvas.style.left = `${left}px`
    if (width === 0) return

    const context = canvas.getContext('2d')!
    context.scale(devicePixelRatio, devicePixelRatio)
    context.fillStyle = getComputedStyle(canvas).color
    drawWaveform(context, clipId, view, { left, right }, height)
    drawThumbnails(context, clipId, view, { left, right }, height)
  })

  // Every rendering means that the placement or the scale can be changed
  useLayoutEffect(draw)

  useEffect(() => {
    const container = canvasRef.current!.closest('[data-timeline-scroll]')!
    let request: number | null = null
    const requestDraw = () => {
      request ??= requestAnimationFrame(() => {
        request = null
        draw()
      })
    }

    const resizeObserver = new ResizeObserver(requestDraw)
    resizeObserver.observe(container)
    container.addEventListener('scroll', requestDraw)
    const unsubscribes = [
      delir.mediaPreview.subscribe(requestDraw),
      // The media and its range are parameters of the clip
      delir.entities.subscribeChildIds('keyframes', clipId, requestDraw),
      delir.entities.subscribeChildIds('assets', '', requestDraw),
    ]
    return () => {
      if (request !== null) cancelAnimationFrame(request)
      resizeObserver.disconnect()
      container.removeEventListener('scroll', requestDraw)
      for (const unsubscribe of unsubscribes) unsubscribe()
    }
  }, [clipId, draw])

  return <canvas ref={canvasRef} className="absolute top-0 text-media-foreground/60" />
}

const drawWaveform = (
  context: CanvasRenderingContext2D,
  clipId: ClipId,
  view: TimelineView,
  range: ClipRange,
  height: number,
) => {
  const columns = delir.mediaPreview.getWaveform(clipId, view, range)
  if (!columns) return

  const center = height / 2
  columns.maxes.forEach((max, x) => {
    const top = center - max * center
    // Silence is drawn as a thin line
    context.fillRect(x, top, 1, Math.max(0.5, center - columns.mins[x] * center - top))
  })
}

const drawThumbnails = (
  context: CanvasRenderingContext2D,
  clipId: ClipId,
  view: TimelineView,
  range: ClipRange,
  height: number,
) => {
  const thumbnails = delir.mediaPreview.getThumbnails(clipId, view, { range, height })
  for (const { left, width, image } of thumbnails ?? []) {
    if (image) context.drawImage(image, left - range.left, 0, width, height)
  }
}
