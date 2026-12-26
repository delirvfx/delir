import type { Point, SnapLine } from '@delirvfx/core2/geometry'

export interface PointerInput {
  /** Position in pixels of the canvas */
  point: Point
  pointerType: string
  shiftKey: boolean
  /** Ctrl, or Command on macOS */
  modKey: boolean
}

/** What a tool shows over the picture */
export interface ToolOverlay {
  marquee: { from: Point; to: Point } | null
  snapLines: readonly SnapLine[]
}

export interface Tool {
  onPointerDown(input: PointerInput): void
  /** Called also while no button is pressed */
  onPointerMove(input: PointerInput): void
  onPointerUp(input: PointerInput): void
  /** Throw away the operation in progress */
  cancel(): void
  getCursor(): string
  getOverlay(): ToolOverlay
}
