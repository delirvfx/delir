/**
 * Adjust a movement so that one of the moving edges stops exactly at a target.
 * The pair that needs the least adjustment wins.
 */
export const snapMovement = ({
  edges,
  movement,
  targets,
  threshold,
}: {
  /** Frames of the moving things before the movement */
  edges: readonly number[]
  movement: number
  targets: readonly number[]
  /** Distance in frames within which an edge is attracted */
  threshold: number
}): { movement: number; snappedFrame: number | null } => {
  const candidates = edges.flatMap((edge) =>
    targets.map((target) => ({ target, distance: target - (edge + movement) })),
  )
  const nearest = candidates
    .filter(({ distance }) => Math.abs(distance) <= threshold)
    .toSorted((a, b) => Math.abs(a.distance) - Math.abs(b.distance))
    .at(0)

  return nearest
    ? { movement: movement + nearest.distance, snappedFrame: nearest.target }
    : { movement, snappedFrame: null }
}
