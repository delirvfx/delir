import type { KeyframeCurve } from '@delirvfx/core2/document'
import { calcCurveRate } from '@delirvfx/core2/keyframe'

export interface Point {
  x: number
  y: number
}

/** `begin` belongs to the first keyframe of a transition, and `end` to the next one */
export type HandleType = 'begin' | 'end'

export type BezierPoints = Extract<KeyframeCurve, { type: 'bezier' }>['points']

const BOUNCE_SAMPLES = 100

/** Move a control point by a distance on the graph, where the transition goes from `begin` to `end` */
export const moveHandle = (
  [x1, y1, x2, y2]: BezierPoints,
  type: HandleType,
  movement: Point,
  begin: Point,
  end: Point,
): BezierPoints => {
  const dx = toRate(movement.x, end.x - begin.x)
  const dy = toRate(movement.y, end.y - begin.y)
  return type === 'begin' ? [clampTime(x1 + dx), y1 + dy, x2, y2] : [x1, y1, clampTime(x2 + dx), y2 + dy]
}

/** Position of a control point on the graph */
export const toHandlePosition = (x: number, y: number, begin: Point, end: Point): Point => ({
  x: begin.x + (end.x - begin.x) * x,
  y: begin.y + (end.y - begin.y) * y,
})

/** Where to grab the control points. The ones on a keyframe are put on the straight line to the other keyframe. */
export const toGrabbablePoints = ([x1, y1, x2, y2]: BezierPoints): BezierPoints => [
  ...((x1 === 0 && y1 === 0 ? [1 / 3, 1 / 3] : [x1, y1]) as [number, number]),
  ...((x2 === 1 && y2 === 1 ? [2 / 3, 2 / 3] : [x2, y2]) as [number, number]),
]

/** Path data of a transition */
export const buildCurvePath = (curve: KeyframeCurve, begin: Point, end: Point): string => {
  const toPoint = (x: number, y: number) => {
    const position = toHandlePosition(x, y, begin, end)
    return `${position.x} ${position.y}`
  }

  switch (curve.type) {
    case 'bezier': {
      const [x1, y1, x2, y2] = curve.points
      return `M ${toPoint(0, 0)} C ${toPoint(x1, y1)} ${toPoint(x2, y2)} ${toPoint(1, 1)}`
    }
    case 'hold':
      return `M ${toPoint(0, 0)} L ${toPoint(1, 0)} L ${toPoint(1, 1)}`
    case 'bounce': {
      const points = Array.from({ length: BOUNCE_SAMPLES + 1 }, (_, index) => {
        const progress = index / BOUNCE_SAMPLES
        return toPoint(progress, calcCurveRate(curve, progress))
      })
      return `M ${points.join(' L ')}`
    }
  }
}

/** A transition without length can't be controlled by distance */
const toRate = (distance: number, length: number) => (length === 0 ? 0 : distance / length)

/** Time can't go out of the transition */
const clampTime = (x: number) => Math.max(0, Math.min(x, 1))
