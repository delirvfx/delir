export interface Point {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

/** Affine transform with the same meaning as the arguments of `setTransform` of Canvas 2D */
export interface Matrix {
  a: number
  b: number
  c: number
  d: number
  e: number
  f: number
}

export const IDENTITY: Matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }

export const translation = (x: number, y: number): Matrix => ({ ...IDENTITY, e: x, f: y })

export const scaling = (x: number, y = x): Matrix => ({ ...IDENTITY, a: x, d: y })

export const rotation = (degrees: number): Matrix => {
  const radian = (degrees * Math.PI) / 180
  const cos = Math.cos(radian)
  const sin = Math.sin(radian)
  return { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 }
}

/** Compose transforms. The last one is applied to a point first. */
export const multiply = (...matrices: Matrix[]): Matrix =>
  matrices.reduce(
    (m, n) => ({
      a: m.a * n.a + m.c * n.b,
      b: m.b * n.a + m.d * n.b,
      c: m.a * n.c + m.c * n.d,
      d: m.b * n.c + m.d * n.d,
      e: m.a * n.e + m.c * n.f + m.e,
      f: m.b * n.e + m.d * n.f + m.f,
    }),
    IDENTITY,
  )

export const transformPoint = ({ a, b, c, d, e, f }: Matrix, { x, y }: Point): Point => ({
  x: a * x + c * y + e,
  y: b * x + d * y + f,
})

/** Returns null when the transform collapses the plane, such as a scale of 0 */
export const invert = ({ a, b, c, d, e, f }: Matrix): Matrix | null => {
  const determinant = a * d - b * c
  if (determinant === 0) return null
  return {
    a: d / determinant,
    b: -b / determinant,
    c: -c / determinant,
    d: a / determinant,
    e: (c * f - d * e) / determinant,
    f: (b * e - a * f) / determinant,
  }
}
