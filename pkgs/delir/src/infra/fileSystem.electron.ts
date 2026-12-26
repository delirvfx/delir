import type { FileSystem } from './fileSystem'

export const electronFileSystem: FileSystem = {
  readFile: (path) => native.fs.readFile(path),
  readTextFile: (path) => native.fs.readTextFile(path),
  writeFile: (path, content) => native.fs.writeFile(path, content),
  exists: (path) => native.fs.exists(path),
  createDirectory: (path) => native.fs.mkdir(path),
  copyFile: (src, dest) => native.fs.copyFile(src, dest),
  moveFile: (src, dest) => native.fs.moveFile(src, dest),
  remove: (path) => native.fs.remove(path),
  openWritable: async (path) => {
    const id = await native.fileWriter.open(path)

    return new WritableStream({
      write: ({ data, position }) => native.fileWriter.write(id, data, position),
      close: () => native.fileWriter.close(id),
      abort: async () => {
        await native.fileWriter.close(id)
        await native.fs.remove(path)
      },
    })
  },
  zipDirectory: (srcDir, destPath) => native.archive.zipDirectory(srcDir, destPath),
  unzip: (srcPath, destDir) => native.archive.unzip(srcPath, destDir),
}
