const PROJECT_FILE = /\.(delir|delirpp)$/i

export const isProjectFile = ({ name }: { name: string }) => PROJECT_FILE.test(name)

/** Find a project among what was dropped */
export const findDroppedProject = ({ items }: DataTransfer): DataTransferItem | null =>
  [...items].find((item) => {
    const file = item.getAsFile()
    return file && isProjectFile(file)
  }) ?? null

/** Files other than projects, which are opened instead of being used as media */
export const getDroppedMedia = ({ items }: DataTransfer): File[] =>
  [...items]
    // Directories are also given as a file
    .filter((item) => item.webkitGetAsEntry()?.isFile)
    .flatMap((item) => item.getAsFile() ?? [])
    .filter((file) => !isProjectFile(file))
