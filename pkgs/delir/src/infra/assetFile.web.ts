import { v4 as uuid } from 'uuid'
import { encodeFilePath } from '@/utils/encodeFilePath'
import { isLocalPath, removeScheme } from '@/utils/savedPath'
import type { AssetFile } from './assetFile'
import { writeBlob } from './fileSystem.web'

/** Paths saved in projects tell that the file is in the storage of the browser, not in the one of the computer */
const SCHEME = 'delir-assets://'
const ROOT = '/assets/'

const createDirectoryPath = () => `${ROOT}${uuid()}`
const toSavedPath = (filePath: string) => `${SCHEME}${filePath.slice(ROOT.length)}`
const toFilePath = (savedPath: string) =>
  savedPath.startsWith(SCHEME) ? `${ROOT}${savedPath.slice(SCHEME.length)}` : null

export const webAssetFile: AssetFile = {
  // Copied into the private storage, because access to picked files is lost on reload
  importFile: async (file) => {
    const path = `${createDirectoryPath()}/${file.name}`
    await writeBlob(path, file)
    return toSavedPath(path)
  },
  createDirectoryPath,
  toSavedPath,
  toFilePath,
  // Served by the service worker
  resolveUrl: (savedPath) =>
    isLocalPath(savedPath)
      ? `${location.origin}/__files/${encodeFilePath(toFilePath(savedPath) ?? removeScheme(savedPath))}`
      : savedPath,
}

/** Start serving the private storage. Requests before this fail. */
export const startFileServer = async () => {
  const controlled = new Promise((resolve) => {
    navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true })
  })
  await navigator.serviceWorker.register('/fileServer.js')
  if (navigator.serviceWorker.controller) return

  // A forced reload leaves the page out of control of the worker that is already active
  const { active } = await navigator.serviceWorker.ready
  active!.postMessage('claim')
  await controlled
}
