import type { ClipId } from '@delirvfx/core2'
import { createContext, use } from 'react'

interface ClipDrag {
  baseClipId: ClipId
  /** Dragged position of the base clip in pixels */
  left: number
}

interface ClipResize extends ClipDrag {
  width: number
}

interface ClipDragContextValue {
  emitClipDrag: (drag: ClipDrag & { top: number }) => void
  emitClipDragEnd: (
    drag: ClipDrag & {
      /** Layer to put the base clip on. Null to keep the layers. */
      layerId: string | null
      isCopying: boolean
    },
  ) => void
  emitClipResize: (resize: ClipResize) => void
  emitClipResizeEnd: (resize: ClipResize) => void
  cancelClipDrag: () => void
}

export const ClipDragContext = createContext<ClipDragContextValue>(null!)

export const useClipDragContext = () => use(ClipDragContext)
