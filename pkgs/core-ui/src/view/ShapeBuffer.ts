import type { Point } from '@delirvfx/core2/geometry'

export type RGBAColor = readonly [r: number, g: number, b: number, a: number]

/** Bytes of a vertex, which is a position and a color */
export const VERTEX_BYTES = 6 * 4

/** Collects shapes as triangles */
export class ShapeBuffer {
  private readonly vertices: number[] = []

  /** Draw a straight line. `width` is in pixels. */
  public addLine(from: Point, to: Point, width: number, color: RGBAColor) {
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    if (length === 0) return
    const x = (((to.y - from.y) / length) * width) / 2
    const y = (((from.x - to.x) / length) * width) / 2
    this.addPolygon(
      [
        { x: from.x + x, y: from.y + y },
        { x: to.x + x, y: to.y + y },
        { x: to.x - x, y: to.y - y },
        { x: from.x - x, y: from.y - y },
      ],
      color,
    )
  }

  /** Draw the lines that connect the points and return to the first one */
  public addOutline(points: readonly Point[], width: number, color: RGBAColor) {
    points.forEach((point, i) => this.addLine(point, points[(i + 1) % points.length], width, color))
  }

  public addSquare({ x, y }: Point, size: number, color: RGBAColor) {
    const half = size / 2
    this.addPolygon(
      [
        { x: x - half, y: y - half },
        { x: x + half, y: y - half },
        { x: x + half, y: y + half },
        { x: x - half, y: y + half },
      ],
      color,
    )
  }

  public addCircle({ x, y }: Point, radius: number, color: RGBAColor) {
    const SEGMENTS = 24
    const points = Array.from({ length: SEGMENTS }, (_, i) => {
      const angle = (i / SEGMENTS) * Math.PI * 2
      return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius }
    })
    this.addPolygon(points, color)
  }

  /** Fill a convex polygon */
  public addPolygon(points: readonly Point[], [r, g, b, a]: RGBAColor) {
    for (let i = 2; i < points.length; i++) {
      for (const { x, y } of [points[0], points[i - 1], points[i]]) this.vertices.push(x, y, r * a, g * a, b * a, a)
    }
  }

  public toArray(): Float32Array<ArrayBuffer> {
    return new Float32Array(this.vertices)
  }
}
