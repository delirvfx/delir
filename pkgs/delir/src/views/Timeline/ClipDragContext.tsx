import type * as Delir from '@delirvfx/core'
import { createContext, type MouseEvent, use } from 'react'
import type { SpreadType } from '@/utils/Spread'

type Clip = SpreadType<Delir.Entity.Clip>

export type ClipEdge = 'head' | 'tail'

/** Uncommitted change of clips being dragged */
export interface ClipDrag {
  clipIds: readonly string[]
  /** Frames to add to the position */
  placedFrames: number
  /** Frames to add to the duration */
  durationFrames: number
  /** Vertical movement in pixels */
  y: number
}

interface ClipDragContextValue {
  beginClipDrag: (clip: Clip, e: MouseEvent) => void
  beginClipResize: (clip: Clip, edge: ClipEdge, e: MouseEvent) => void
}

export const ClipDragContext = createContext<ClipDragContextValue>(null!)

export const useClipDragContext = () => use(ClipDragContext)
