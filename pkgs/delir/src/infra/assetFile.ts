import { electronAssetFile } from './assetFile.electron'
import { webAssetFile } from './assetFile.web'
import { isElectron } from './runtime'

/** Media files referred by projects */
export interface AssetFile {
  /** Make the file available to projects, and resolve to the path to save in them */
  importFile: (file: File) => Promise<string>
  /** Directory to extract the media of a project package into. Null when the user has to choose one. */
  createDirectoryPath: () => string | null
  /** Convert a `file://` path saved in projects to the URL that can be fetched */
  resolveUrl: (path: string) => string
}

export const assetFile: AssetFile = isElectron ? electronAssetFile : webAssetFile
