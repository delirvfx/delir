import { type AnyParameterTypeDescriptor, calcValueAt, type Keyframe, type KeyframeCurve } from '@delirvfx/core2'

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

/** Path data of a bouncing transition, sampled from the values to be rendered */
export const buildBouncePath = (
  descriptor: AnyParameterTypeDescriptor,
  keyframe: Keyframe,
  nextKeyframe: Keyframe,
  toPoint: (frameOnClip: number, value: number) => Point,
): string => {
  // Integers would draw stairs
  const smoothDescriptor = { ...descriptor, type: 'FLOAT' } as AnyParameterTypeDescriptor
  const duration = nextKeyframe.frameOnClip - keyframe.frameOnClip

  const points = Array.from(Array(BOUNCE_SAMPLES + 1).keys(), (index) => {
    const frame = keyframe.frameOnClip + (duration * index) / BOUNCE_SAMPLES
    const { x, y } = toPoint(frame, calcValueAt(smoothDescriptor, [keyframe, nextKeyframe], frame) as number)
    return `${x} ${y}`
  })
  return `M ${points.join(' L ')}`
}

/** A transition without length can't be controlled by distance */
const toRate = (distance: number, length: number) => (length === 0 ? 0 : distance / length)

/** Time can't go out of the transition */
const clampTime = (x: number) => Math.max(0, Math.min(x, 1))
