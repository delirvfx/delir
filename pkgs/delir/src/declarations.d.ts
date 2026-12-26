import type { AppContext } from '@fleur/fleur'
import type { NativeApi } from '../electron/NativeApi'

declare global {
  const __DEV__: boolean

  /** Exposed by the preload script */
  const native: NativeApi

  interface Window {
    /** Exposed for debugging from DevTools */
    delir: AppContext
  }
}
