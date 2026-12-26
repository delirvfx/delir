import type { FileDialog } from './fileDialog'

export const electronFileDialog: FileDialog = {
  pickFile: async ({ title, type }) => {
    const [path] = await native.dialog.showOpenDialog({ title, filters: [type], properties: ['openFile'] })
    return path ?? null
  },
  pickDestination: ({ type, ...options }) => native.dialog.showSaveDialog({ ...options, filters: [type] }),
}
