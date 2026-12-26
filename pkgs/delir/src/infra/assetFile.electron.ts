import { encodeFilePath } from '@/utils/encodeFilePath'
import { isLocalPath, removeScheme } from '@/utils/savedPath'
import type { AssetFile } from './assetFile'

const SCHEME = 'file://'

const toSavedPath = (filePath: string) => `${SCHEME}${filePath}`
const toFilePath = (savedPath: string) => (savedPath.startsWith(SCHEME) ? savedPath.slice(SCHEME.length) : null)

export const electronAssetFile: AssetFile = {
  importFile: async (file) => toSavedPath(native.fs.getPathForFile(file)),
  createDirectoryPath: () => null,
  toSavedPath,
  toFilePath,
  // Served by the main process
  resolveUrl: (savedPath) =>
    isLocalPath(savedPath) ? `local-file://local/${encodeFilePath(removeScheme(savedPath))}` : savedPath,
}
