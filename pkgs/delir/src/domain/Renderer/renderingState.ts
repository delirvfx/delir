import type { RenderingProgress } from '@ragg/deream'
import { proxy } from 'valtio'

/** State of the export of a movie */
export const renderingState = proxy<{ isInRendering: boolean; progress: RenderingProgress | null }>({
  isInRendering: false,
  progress: null,
})
