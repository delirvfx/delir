import { BlobReader, ZipReader, ZipWriter } from '@zip.js/zip.js'
import { basename, dirname, join } from 'pathe'
import { v4 as uuid } from 'uuid'
import type { FileSystem } from './fileSystem'

const PICKED_ROOT = '/picked/'

/** Files the user picked, which are out of the private storage. Forgotten on reload. */
const pickedFiles = new Map<string, FileSystemFileHandle>()

/** Give a path to a picked file, to handle it in the same way as files in the private storage */
export const registerPickedFile = (handle: FileSystemFileHandle): string => {
  const path = `${PICKED_ROOT}${uuid()}/${handle.name}`
  pickedFiles.set(path, handle)
  return path
}

const getDirectoryHandle = async (path: string, options?: FileSystemGetDirectoryOptions) => {
  let directory = await navigator.storage.getDirectory()
  for (const name of path.split('/').filter(Boolean)) directory = await directory.getDirectoryHandle(name, options)
  return directory
}

const getFileHandle = async (path: string, options?: FileSystemGetFileOptions) => {
  if (path.startsWith(PICKED_ROOT)) {
    const handle = pickedFiles.get(path)
    if (!handle) throw new DOMException(`The file is no longer accessible: ${basename(path)}`, 'NotFoundError')
    return handle
  }
  const directory = await getDirectoryHandle(dirname(path), options)
  return directory.getFileHandle(basename(path), options)
}

const getFile = async (path: string) => (await getFileHandle(path)).getFile()

const createWritable = async (path: string) => (await getFileHandle(path, { create: true })).createWritable()

export const writeBlob = async (path: string, blob: Blob) => {
  await blob.stream().pipeTo(await createWritable(path))
}

const removeFile = async (path: string) => {
  const directory = await getDirectoryHandle(dirname(path))
  await directory.removeEntry(basename(path), { recursive: true })
}

export const webFileSystem: FileSystem = {
  readFile: async (path) => new Uint8Array(await (await getFile(path)).arrayBuffer()),
  readTextFile: async (path) => (await getFile(path)).text(),
  writeFile: async (path, content) => {
    const writable = await createWritable(path)
    await writable.write(content)
    await writable.close()
  },
  exists: (path) =>
    getFileHandle(path).then(
      () => true,
      () => false,
    ),
  createDirectory: async (path) => {
    await getDirectoryHandle(path, { create: true })
  },
  copyFile: async (src, dest) => writeBlob(dest, await getFile(src)),
  moveFile: async (src, dest) => {
    await writeBlob(dest, await getFile(src))
    await removeFile(src)
  },
  remove: removeFile,
  openWritable: createWritable,
  zipDirectory: async (srcDir, destPath) => {
    const writer = new ZipWriter(await createWritable(destPath))
    for await (const [name, handle] of (await getDirectoryHandle(srcDir)).entries()) {
      if (handle.kind === 'file') {
        await writer.add(name, new BlobReader(await (handle as FileSystemFileHandle).getFile()))
      }
    }
    await writer.close()
  },
  unzip: async (srcPath, destDir) => {
    const reader = new ZipReader(new BlobReader(await getFile(srcPath)))
    for (const entry of await reader.getEntries()) {
      if (!entry.directory) await entry.getData(await createWritable(join(destDir, entry.filename)))
    }
    await reader.close()
  },
}
