import type { RendererId } from '../document/schema'
import type { RuntimeValues } from '../params/values'
import { IDENTITY, type Matrix, multiply, rotation, type Size, scaling, translation } from './matrix'

/** Box of a clip before it is placed, and the transform to place it on the composition */
export interface ClipFrame {
  size: Size
  matrix: Matrix
}

/**
 * Calculate where a clip is drawn.
 * `contentSize` is the size of the image, the video or the text.
 */
export const getClipFrame = (
  renderer: RendererId,
  params: RuntimeValues,
  contentSize: Size,
  composition: Size,
): ClipFrame | null => {
  const { x, y, scale, rotate, align } = params as Record<string, number> & { align: string }
  const { width, height } = contentSize

  switch (renderer) {
    case 'solid':
      return {
        size: { width: composition.width, height: composition.height },
        matrix: multiply(translation(x, y), scaling(scale / 100)),
      }
    case 'image':
    case 'video':
      return {
        size: contentSize,
        matrix: placeAroundCenter({ x, y }, contentSize, multiply(scaling(scale / 100), rotation(rotate))),
      }
    case 'text': {
      const alignOffset = align === 'center' ? -width / 2 : align === 'right' ? -width : 0
      return {
        size: { width, height },
        matrix: placeAroundCenter({ x: x + alignOffset, y }, contentSize, rotation(rotate)),
      }
    }
    case 'p5js':
      return { size: composition, matrix: IDENTITY }
    default:
      return null
  }
}

const placeAroundCenter = ({ x, y }: { x: number; y: number }, { width, height }: Size, transform: Matrix) =>
  multiply(translation(x + width / 2, y + height / 2), transform, translation(-width / 2, -height / 2))
