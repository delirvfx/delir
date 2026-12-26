import type { RGB, RGBA } from '@delirvfx/core2/document'

export const toCssColor = (color: RGB | RGBA): string =>
  `rgba(${color.r}, ${color.g}, ${color.b}, ${color.type === 'rgba' ? color.a : 1})`
