import { createContext, use } from 'react'

export type EmitClipDragHandler = (arg: { nextX: number; nextY: number; originalPlacedFrame: number }) => void

export type EmitClipResizeHandler = (arg: { nextX: number; originalPlacedFrame: number; deltaWidth: number }) => void

interface ClipDragContextValue {
  emitClipDrag: EmitClipDragHandler
  emitClipDragEnd: EmitClipDragHandler
  emitClipResize: EmitClipResizeHandler
  emitClipResizeEnd: EmitClipResizeHandler
}

export const ClipDragContext = createContext<ClipDragContextValue>(null!)

export const useClipDragContext = () => use(ClipDragContext)
