import type { ClipId } from '@delirvfx/core2/document'
import { useSyncExternalStore } from 'react'
import { delirUI } from '@/domain/delir'

const subscribe = (listener: () => void) => delirUI.selection.subscribe(listener)
const getClipIds = () => delirUI.selection.getClipIds()

/** Subscribe to the selected clips */
export const useSelectedClipIds = (): readonly ClipId[] => useSyncExternalStore(subscribe, getClipIds)
