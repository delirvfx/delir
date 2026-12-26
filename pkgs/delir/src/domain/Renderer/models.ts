import type { ClipId } from '@delirvfx/core2/document'
import { UserCodeException } from '@delirvfx/core2/exceptions'
import { delir } from '@/domain/delir'

/** Whether the error was thrown by code of the clip or its effects */
export const hasErrorInClip = (clipId: ClipId, error: Error | null): boolean => {
  if (!(error instanceof UserCodeException)) return false
  const { type, entityId } = error.location
  return type === 'clip' ? entityId === clipId : delir.entities.get('effects', entityId)?.clipId === clipId
}
