import type { AssetId } from '@delirvfx/core2/document'

export interface ParameterTarget {
  type: 'clip' | 'effect'
  entityId: string
  paramName: string
}

/** What is dragged between views */
export type DragEntity = { type: 'asset'; assetId: AssetId }

export interface NotificationEntry {
  id: string
  title?: string
  message?: string
  level: 'info' | 'error'
  detail?: string
  timeout?: number
}
