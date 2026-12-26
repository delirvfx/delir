import { Platform } from '@/utils/platform'
import { startFileServer } from './assetFile.web'
import { isElectron } from './runtime'

/** Prepare what the platform needs before the app starts */
export const setupPlatform = async () => {
  if (isElectron) {
    // Styles by these classes make room for the window buttons, which overlap the page
    document.body.classList.toggle('platform-mac', Platform.isMacOS)
    document.body.classList.toggle('platform-win', Platform.isWindows)
    document.body.classList.toggle('platform-linux', Platform.isLinux)
    return
  }

  if (!('showSaveFilePicker' in window)) throw new Error('This browser is not supported. Use Chrome or Edge.')
  await startFileServer()
}
