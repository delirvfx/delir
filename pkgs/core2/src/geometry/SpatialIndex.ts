import type { ClipId } from '../document/schema'
import type { FrameScene } from '../evaluator/FrameScene'
import { type ClipFrame, getClipFrame } from './clipFrame'
import { invert, type Point, type Size, transformPoint } from './matrix'

export interface PlacedClip extends ClipFrame {
  clipId: ClipId
  /** Corners on the composition, clockwise from the top left before the rotation */
  corners: [Point, Point, Point, Point]
}

/** Where the clips of a frame are. Few clips are shown at once, so they are searched one by one. */
export class SpatialIndex {
  /** From the back to the front */
  public readonly clips: readonly PlacedClip[]

  constructor(scene: FrameScene, contentSizes: ReadonlyMap<ClipId, Size>) {
    this.clips = scene.clips.flatMap(({ clipId, renderer, params }) => {
      // The picture of a sketch covers the composition, so it isn't an object to pick
      if (renderer === 'p5js') return []
      const contentSize = renderer === 'solid' ? scene.composition : contentSizes.get(clipId)
      const frame = contentSize && getClipFrame(renderer, params, contentSize, scene.composition)
      if (!frame) return []

      const { width, height } = frame.size
      const corners = [
        { x: 0, y: 0 },
        { x: width, y: 0 },
        { x: width, y: height },
        { x: 0, y: height },
      ].map((corner) => transformPoint(frame.matrix, corner)) as PlacedClip['corners']
      return [{ clipId, ...frame, corners }]
    })
  }

  public get(clipId: ClipId): PlacedClip | null {
    return this.clips.find((clip) => clip.clipId === clipId) ?? null
  }

  /** The frontmost clip at a point of the composition */
  public findAt(point: Point): PlacedClip | null {
    return (
      this.clips.findLast(({ matrix, size }) => {
        const inverse = invert(matrix)
        if (!inverse) return false
        const { x, y } = transformPoint(inverse, point)
        return x >= 0 && x <= size.width && y >= 0 && y <= size.height
      }) ?? null
    )
  }

  /** Clips whose bounds overlap the rectangle between two points of the composition */
  public findBetween(from: Point, to: Point): PlacedClip[] {
    const area = getBounds([from, to])
    return this.clips.filter(({ corners }) => {
      const bounds = getBounds(corners)
      return (
        bounds.minX <= area.maxX && bounds.maxX >= area.minX && bounds.minY <= area.maxY && bounds.maxY >= area.minY
      )
    })
  }
}

export const getBounds = (points: readonly Point[]) => ({
  minX: Math.min(...points.map(({ x }) => x)),
  maxX: Math.max(...points.map(({ x }) => x)),
  minY: Math.min(...points.map(({ y }) => y)),
  maxY: Math.max(...points.map(({ y }) => y)),
})

export const getCenter = ({ corners }: PlacedClip): Point => ({
  x: (corners[0].x + corners[2].x) / 2,
  y: (corners[0].y + corners[2].y) / 2,
})
