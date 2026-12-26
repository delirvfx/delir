import type { PreviewState } from '@delirvfx/core2/host'
import { useSyncExternalStore } from 'react'
import { delir } from '@/domain/delir'

const subscribe = (listener: () => void) => delir.preview.subscribe(listener)
const getState = () => delir.preview.getState()

/** Subscribe to the state of the preview. It isn't updated on every frame while playing. */
export const usePreviewState = (): PreviewState => useSyncExternalStore(subscribe, getState)
