import type { Viewport } from '@delirvfx/core2/geometry'
import { useSyncExternalStore } from 'react'
import { delirUI } from '@/domain/delir'

const subscribe = (listener: () => void) => delirUI.view.subscribe(listener)
const getViewport = () => delirUI.view.getViewport()

/** Subscribe to how the composition is shown on the canvas */
export const useViewport = (): Viewport => useSyncExternalStore(subscribe, getViewport)
