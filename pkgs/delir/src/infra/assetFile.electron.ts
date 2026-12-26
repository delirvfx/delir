import { encodeFilePath } from '@/utils/encodeFilePath'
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
  resolveUrl: (savedPath) => {
    const filePath = toFilePath(savedPath)
    return filePath === null ? savedPath : `local-file://local/${encodeFilePath(filePath)}`
  },
}
