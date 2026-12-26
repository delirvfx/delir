import type { HistoryState } from '@delirvfx/core2/document'
import { useSyncExternalStore } from 'react'
import { delir } from '@/domain/delir'

const subscribe = (listener: () => void) => delir.history.subscribe(listener)
const getState = () => delir.history.getState()

export const useHistoryState = (): HistoryState => useSyncExternalStore(subscribe, getState)
