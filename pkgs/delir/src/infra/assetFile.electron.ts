import { encodeAssetPath } from '@/utils/assetPath'
import type { AssetFile } from './assetFile'

export const electronAssetFile: AssetFile = {
  importFile: async (file) => `file://${native.fs.getPathForFile(file)}`,
  createDirectoryPath: () => null,
  // Served by the main process
  resolveUrl: (path) => (path.startsWith('file://') ? `delir-asset://local/${encodeAssetPath(path)}` : path),
}
