import { useSyncExternalStore } from 'react'
import { delir } from '@/domain/delir'

const subscribe = (listener: () => void) => delir.preview.subscribeFrame(listener)
const getFrame = () => delir.preview.getFrame()

/** Subscribe to the frame shown now. Use this only in small components, because it changes on every frame. */
export const usePreviewFrame = (): number => useSyncExternalStore(subscribe, getFrame)
