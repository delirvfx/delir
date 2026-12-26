import { Platform } from '@/utils/platform'
import { startFileServer } from './assetFile.web'
import { clearDownloads } from './fileSystem.web'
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

  // Every project and asset is kept in the private storage
  if (!('createWritable' in FileSystemFileHandle.prototype)) {
    throw new Error('This browser is too old to run Delir. Update it, or use another one.')
  }
  await Promise.all([startFileServer(), clearDownloads()])
}
