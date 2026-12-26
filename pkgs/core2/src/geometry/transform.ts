import type { ParamChange } from '../document/commands/clips'
import type { FrameScene } from '../evaluator/FrameScene'
import type { Point } from './matrix'
import { getBounds, getCenter, type PlacedClip, type SpatialIndex } from './SpatialIndex'
import { type SnapLine, snapMovement } from './snap'

export type HandleId = 'move' | 'scale-0' | 'scale-1' | 'scale-2' | 'scale-3' | 'rotate'

export interface TransformInput {
  /** Clips to transform, whose values are taken from the scene */
  clipIds: readonly string[]
  handle: HandleId
  from: Point
  to: Point
  /** Distance to snap at, or 0 to turn it off */
  snapDistance: number
  /** Restrict moving to an axis, and rotating to steps */
  isConstrained: boolean
}

export interface TransformResult {
  changes: ParamChange[]
  snapLines: SnapLine[]
}

const ROTATION_STEP = 15

/** Calculate new values of parameters after dragging a handle. Positions are on the composition. */
export const transformClips = (scene: FrameScene, index: SpatialIndex, input: TransformInput): TransformResult => {
  const targets = scene.clips.flatMap((clip) => {
    const placed = input.clipIds.includes(clip.clipId) && index.get(clip.clipId)
    return placed ? [{ clip, placed }] : []
  })
  if (targets.length === 0) return { changes: [], snapLines: [] }

  const change = (clip: FrameScene['clips'][number], paramName: string, value: number): ParamChange => ({
    clipId: clip.clipId,
    paramName,
    frameOnClip: clip.frameOnClip,
    value,
  })

  if (input.handle === 'move') {
    const { movement, lines } = calcMovement(
      scene,
      index,
      targets.map(({ placed }) => placed),
      input,
    )
    return {
      changes: targets.flatMap(({ clip }) => [
        change(clip, 'x', Math.round((clip.params.x as number) + movement.x)),
        change(clip, 'y', Math.round((clip.params.y as number) + movement.y)),
      ]),
      snapLines: lines,
    }
  }

  const changes = targets.flatMap(({ clip, placed }) => {
    if (input.handle === 'rotate') {
      if (typeof clip.params.rotate !== 'number') return []
      const center = getCenter(placed)
      const angle = clip.params.rotate + angleFrom(center, input.to) - angleFrom(center, input.from)
      const value = input.isConstrained ? Math.round(angle / ROTATION_STEP) * ROTATION_STEP : roundValue(angle)
      return [change(clip, 'rotate', value)]
    }

    if (typeof clip.params.scale !== 'number') return []
    // A solid is scaled from its top left corner, the others from the center
    const origin = clip.renderer === 'solid' ? placed.corners[0] : getCenter(placed)
    const before = distance(origin, input.from)
    if (before === 0) return []
    return [change(clip, 'scale', roundValue(clip.params.scale * (distance(origin, input.to) / before)))]
  })
  return { changes, snapLines: [] }
}

/** Handles that change parameters of the clip */
export const getHandleIds = (scene: FrameScene, clipId: string): HandleId[] => {
  const clip = scene.clips.find((clip) => clip.clipId === clipId)
  if (!clip) return []
  const handles: HandleId[] = []
  if (typeof clip.params.x === 'number' && typeof clip.params.y === 'number') handles.push('move')
  if (typeof clip.params.scale === 'number') {
    // The first corner of a solid is the origin of its scaling
    if (clip.renderer !== 'solid') handles.push('scale-0')
    handles.push('scale-1', 'scale-2', 'scale-3')
  }
  if (typeof clip.params.rotate === 'number') handles.push('rotate')
  return handles
}

const calcMovement = (
  scene: FrameScene,
  index: SpatialIndex,
  moving: PlacedClip[],
  { from, to, clipIds, snapDistance, isConstrained }: TransformInput,
) => {
  const movement = { x: to.x - from.x, y: to.y - from.y }
  if (isConstrained) {
    if (Math.abs(movement.x) > Math.abs(movement.y)) movement.y = 0
    else movement.x = 0
  }
  if (snapDistance === 0) return { movement, lines: [] }

  const { width, height } = scene.composition
  const others = index.clips.filter(({ clipId }) => !clipIds.includes(clipId)).map(({ corners }) => getEdges(corners))
  return snapMovement(
    movement,
    getEdges(moving.flatMap(({ corners }) => corners)),
    {
      x: [0, width / 2, width, ...others.flatMap(({ x }) => x)],
      y: [0, height / 2, height, ...others.flatMap(({ y }) => y)],
    },
    snapDistance,
  )
}

const getEdges = (points: readonly Point[]) => {
  const { minX, maxX, minY, maxY } = getBounds(points)
  return { x: [minX, (minX + maxX) / 2, maxX], y: [minY, (minY + maxY) / 2, maxY] }
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const angleFrom = (center: Point, point: Point) => (Math.atan2(point.y - center.y, point.x - center.x) * 180) / Math.PI
const roundValue = (value: number) => Math.round(value * 100) / 100
