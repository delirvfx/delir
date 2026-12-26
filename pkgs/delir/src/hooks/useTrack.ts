import type { Keyframe } from '@delirvfx/core2/document'
import { useCallback, useSyncExternalStore } from 'react'
import { delir } from '@/domain/delir'

/** Subscribe to the keyframes of a parameter, in order of time */
export const useTrack = (ownerId: string, paramName: string): readonly Keyframe[] => {
  const subscribe = useCallback(
    (listener: () => void) => delir.entities.subscribeTrack(ownerId, paramName, listener),
    [ownerId, paramName],
  )
  return useSyncExternalStore(subscribe, () => delir.entities.getTrack(ownerId, paramName))
}
