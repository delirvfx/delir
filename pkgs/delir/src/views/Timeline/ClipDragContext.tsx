import type { ClipId } from '@delirvfx/core2/document'
import type { ClipEdge } from '@delirvfx/core2/geometry'
import { createContext, type MouseEvent, use } from 'react'

interface ClipDragContextValue {
  beginClipDrag: (clipId: ClipId, e: MouseEvent) => void
  beginClipResize: (clipId: ClipId, edge: ClipEdge, e: MouseEvent) => void
}

export const ClipDragContext = createContext<ClipDragContextValue>(null!)

export const useClipDragContext = () => use(ClipDragContext)
