/// <reference types="next" />
/// <reference types="next/image-types/global" />

import type { Delir } from '@delirvfx/core2'
import type { NativeApi } from '../electron/NativeApi'

declare global {
  /** Exposed by the preload script. Only modules in `infra` may use it. */
  const native: NativeApi

  interface FilePickerOptions {
    types?: { description?: string; accept: Record<string, string[]> }[]
  }

  interface DataTransferItem {
    /** Missing in the DOM library of TypeScript, and available only on Chromium */
    getAsFileSystemHandle?(): Promise<FileSystemHandle | null>
  }

  interface Window {
    /** Available on Chromium */
    showOpenFilePicker: (options?: FilePickerOptions) => Promise<FileSystemFileHandle[]>
    showSaveFilePicker: (options?: FilePickerOptions & { suggestedName?: string }) => Promise<FileSystemFileHandle>

    /** Exposed for debugging from DevTools */
    delir: Delir
  }
}
