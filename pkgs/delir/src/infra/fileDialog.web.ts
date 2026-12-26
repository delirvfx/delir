import { pickFile } from '@/utils/pickFile'
import type { FileDialog, FileType } from './fileDialog'
import { createDownloadedFile, registerPickedFile } from './fileSystem.web'

/** Only Chromium lets pages write to files that the user picked */
const hasFilePickers = 'showSaveFilePicker' in globalThis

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
  pickFile: async ({ type }) => {
    if (!hasFilePickers) {
      const file = await pickFile(type.extensions.map((extension) => `.${extension}`).join())
      return file && registerPickedFile(createDownloadedFile(file.name, file))
    }
    return pick(async () => {
      const [handle] = await window.showOpenFilePicker({ types: toPickerTypes(type) })
      return handle
    })
  },
  pickDestination: async ({ type }) => {
    const suggestedName = `Untitled.${type.extensions[0]}`
    if (!hasFilePickers) return registerPickedFile(createDownloadedFile(suggestedName))
    return pick(() => window.showSaveFilePicker({ suggestedName, types: toPickerTypes(type) }))
  },
}
