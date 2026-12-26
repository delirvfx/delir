import type { Point } from './matrix'

export interface SnapLine {
  axis: 'x' | 'y'
  /** Position on the axis */
  position: number
}

interface Edges {
  x: number[]
  y: number[]
}

/** Adjust a movement so that an edge of the moving object meets the nearest target within the distance */
export const snapMovement = (
  movement: Point,
  moving: Edges,
  targets: Edges,
  distance: number,
): { movement: Point; lines: SnapLine[] } => {
  const snapped = { ...movement }
  const lines: SnapLine[] = []
  for (const axis of ['x', 'y'] as const) {
    let nearest: { gap: number; position: number } | null = null
    for (const edge of moving[axis]) {
      for (const position of targets[axis]) {
        const gap = position - (edge + movement[axis])
        if (Math.abs(gap) <= distance && (!nearest || Math.abs(gap) < Math.abs(nearest.gap)))
          nearest = { gap, position }
      }
    }
    if (!nearest) continue
    snapped[axis] += nearest.gap
    lines.push({ axis, position: nearest.position })
  }
  return { movement: snapped, lines }
}
