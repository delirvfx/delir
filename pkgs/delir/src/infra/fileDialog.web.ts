import type { FileDialog, FileType } from './fileDialog'
import { registerPickedFile } from './fileSystem.web'

const toPickerTypes = ({ name, extensions }: FileType) => [
  { description: name, accept: { 'application/octet-stream': extensions.map((ext) => `.${ext}`) } },
]

const pick = async (show: () => Promise<FileSystemFileHandle>) => {
  try {
    return registerPickedFile(await show())
  } catch (e) {
    if (e.name === 'AbortError') return null
    throw e
  }
}

export const webFileDialog: FileDialog = {
  pickFile: ({ type }) =>
    pick(async () => {
      const [handle] = await window.showOpenFilePicker({ types: toPickerTypes(type) })
      return handle
    }),
  pickDestination: ({ type }) =>
    pick(() =>
      window.showSaveFilePicker({ suggestedName: `Untitled.${type.extensions[0]}`, types: toPickerTypes(type) }),
    ),
}
