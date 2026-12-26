import type { Point, Size } from './matrix'

/** How the composition is shown on a canvas. Positions are in pixels of the canvas. */
export interface Viewport {
  scale: number
  /** Position of the top left corner of the composition */
  x: number
  y: number
}

const MIN_SCALE = 0.05
const MAX_SCALE = 32

const clampScale = (scale: number) => Math.max(MIN_SCALE, Math.min(scale, MAX_SCALE))

export const toCompositionPoint = ({ scale, x, y }: Viewport, point: Point): Point => ({
  x: (point.x - x) / scale,
  y: (point.y - y) / scale,
})

export const toCanvasPoint = ({ scale, x, y }: Viewport, point: Point): Point => ({
  x: point.x * scale + x,
  y: point.y * scale + y,
})

/** Change the scale while keeping what is shown at the point */
export const zoomViewport = (viewport: Viewport, scale: number, point: Point): Viewport => {
  const clamped = clampScale(scale)
  const fixed = toCompositionPoint(viewport, point)
  return { scale: clamped, x: point.x - fixed.x * clamped, y: point.y - fixed.y * clamped }
}

export const panViewport = (viewport: Viewport, movement: Point): Viewport => ({
  ...viewport,
  x: viewport.x + movement.x,
  y: viewport.y + movement.y,
})

/** Put the composition on the center of the canvas */
export const centerViewport = (composition: Size, canvas: Size, scale: number): Viewport => {
  const clamped = clampScale(scale)
  return {
    scale: clamped,
    x: (canvas.width - composition.width * clamped) / 2,
    y: (canvas.height - composition.height * clamped) / 2,
  }
}

/** Show the whole composition with a margin, without enlarging it */
export const fitViewport = (composition: Size, canvas: Size, margin: number): Viewport => {
  const scale = Math.min(
    (canvas.width - margin * 2) / composition.width,
    (canvas.height - margin * 2) / composition.height,
    1,
  )
  return centerViewport(composition, canvas, scale)
}
