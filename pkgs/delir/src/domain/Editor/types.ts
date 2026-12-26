import type { AssetId, ClipId } from '@delirvfx/core2'

export interface ParameterTarget {
  type: 'clip' | 'effect'
  entityId: string
  paramName: string
}

/** What is dragged between views */
export type DragEntity = { type: 'asset'; assetId: AssetId } | { type: 'clip'; baseClipId: ClipId }

export interface NotificationEntry {
  id: string
  title?: string
  message?: string
  level: 'info' | 'error'
  detail?: string
  timeout?: number
}
