/** Every channel is between 0 and 1 */
export interface RGBColor {
  type: 'rgb'
  r: number
  g: number
  b: number
  a: number
}

/** Every channel is between 0 and 1 */
export interface HSVColor {
  type: 'hsv'
  h: number
  s: number
  v: number
  a: number
}

export type Color = RGBColor | HSVColor

export function hsvToRgb(h: number, s: number, v: number): [r: number, g: number, b: number] {
  const i = Math.floor(h * 6)
  const f = h * 6 - i
  const p = v * (1 - s)
  const q = v * (1 - f * s)
  const t = v * (1 - (1 - f) * s)

  switch (i % 6) {
    case 0:
      return [v, t, p]
    case 1:
      return [q, v, p]
    case 2:
      return [p, v, t]
    case 3:
      return [p, q, v]
    case 4:
      return [t, p, v]
    case 5:
      return [v, p, q]
    default:
      return [0, 0, 0]
  }
}

export function rgbToHsv(r: number, g: number, b: number): [h: number, s: number, v: number] {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  const v = max
  const s = max === 0 ? 0 : d / max

  if (d === 0) return [0, s, v]

  let h: number
  if (max === r) {
    h = ((g - b) / d + (g < b ? 6 : 0)) / 6
  } else if (max === g) {
    h = ((b - r) / d + 2) / 6
  } else {
    h = ((r - g) / d + 4) / 6
  }

  return [h, s, v]
}
