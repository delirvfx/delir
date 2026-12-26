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

/** Find the smallest adjustment that puts one of the edges exactly on a target within the distance */
export const findSnap = (
  edges: readonly number[],
  targets: readonly number[],
  distance: number,
): { gap: number; position: number } | null => {
  let nearest: { gap: number; position: number } | null = null
  for (const edge of edges) {
    for (const position of targets) {
      const gap = position - edge
      if (Math.abs(gap) <= distance && (!nearest || Math.abs(gap) < Math.abs(nearest.gap))) nearest = { gap, position }
    }
  }
  return nearest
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
    const edges = moving[axis].map((edge) => edge + movement[axis])
    const snap = findSnap(edges, targets[axis], distance)
    if (!snap) continue
    snapped[axis] += snap.gap
    lines.push({ axis, position: snap.position })
  }
  return { movement: snapped, lines }
}
