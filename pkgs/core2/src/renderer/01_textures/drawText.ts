import { GENERIC_FAMILIES } from '../../params/clipTypes'
import type { RuntimeValues } from '../../params/values'
import type { ColorRGBA } from '../../values'

interface TextParams {
  text: string
  family: string | null
  weight: string
  size: number
  lineHeight: number
  color: ColorRGBA
}

/** Parameters that change the picture of a text, as a key */
export const getTextKey = (params: RuntimeValues) => {
  const { text, family, weight, size, lineHeight, color } = params as unknown as TextParams
  return JSON.stringify([text, family, weight, size, lineHeight, color.toCSSColor()])
}

/** Draw a text without its placement. Returns null when there is nothing to draw. */
export const drawText = (params: RuntimeValues) => {
  const { text, family, weight, size, lineHeight, color } = params as unknown as TextParams
  const lines = String(text).split('\n')
  const lineHeightPx = size * (lineHeight / 100)
  const familyName = family === null || GENERIC_FAMILIES.includes(family) ? (family ?? 'serif') : `"${family}"`
  const font = `${weight} ${size}px/${lineHeightPx}px ${familyName}`

  const measuring = new OffscreenCanvas(1, 1).getContext('2d')!
  measuring.font = font
  const width = Math.max(...lines.map((line) => measuring.measureText(line).width))
  const height = lines.length * lineHeightPx
  if (width === 0 || height <= 0) return null

  // Letters can stick out of the box
  const margin = Math.ceil(size)
  const canvas = new OffscreenCanvas(Math.ceil(width) + margin * 2, Math.ceil(height) + margin * 2)
  const context = canvas.getContext('2d')!
  context.font = font
  context.textBaseline = 'top'
  context.fillStyle = color.toCSSColor()
  lines.forEach((line, index) => context.fillText(line, margin, margin + lineHeightPx * index))
  return { canvas, size: { width, height }, margin }
}
