import { electronFileDialog } from './fileDialog.electron'
import { webFileDialog } from './fileDialog.web'
import { isElectron } from './runtime'

export interface FileType {
  name: string
  /** Without the leading dot */
  extensions: string[]
}

export const PROJECT_FILE_TYPE: FileType = { name: 'Delir Project File', extensions: ['delir'] }

/** Every function resolves to null when cancelled */
export interface FileDialog {
  pickFile: (options: { title?: string; type: FileType }) => Promise<string | null>
  /** Ask where to save a file, without writing it */
  pickDestination: (options: { title?: string; buttonLabel?: string; type: FileType }) => Promise<string | null>
}

export const fileDialog: FileDialog = isElectron ? electronFileDialog : webFileDialog

/** Available only on Electron. Null when cancelled. */
export const pickExportDirectory = async (): Promise<string | null> => {
  const [path] = await native.dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
  return path ?? null
}
