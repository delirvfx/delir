import { createDownloadedFile, registerPickedFile } from './fileSystem.web'
import { isElectron } from './runtime'

/**
 * Get the path of a dropped file, which is handled in the same way as the ones picked in a dialog.
 * Call this before the drop event ends, because the item is emptied then.
 */
export const getDroppedFilePath = async (item: DataTransferItem): Promise<string> => {
  if (isElectron) return native.fs.getPathForFile(item.getAsFile()!)
  if (!item.getAsFileSystemHandle) {
    const file = item.getAsFile()!
    return registerPickedFile(createDownloadedFile(file.name, file))
  }
  return registerPickedFile((await item.getAsFileSystemHandle()) as FileSystemFileHandle)
}
