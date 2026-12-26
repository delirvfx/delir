import type { StreamTargetChunk } from '@ragg/deream'
import { BlobReader, ZipReader, ZipWriter } from '@zip.js/zip.js'
import { basename, dirname, join } from 'pathe'
import { v4 as uuid } from 'uuid'
import type { FileSystem } from './fileSystem'

const PICKED_ROOT = '/picked/'
const DOWNLOADS_ROOT = '/downloads'

/** The part of `FileSystemFileHandle` that is needed for files out of the private storage */
interface PickedFile {
  name: string
  getFile: () => Promise<File>
  createWritable: () => Promise<WritableStream<StreamTargetChunk | Uint8Array<ArrayBuffer>>>
}

/** Files the user picked, which are out of the private storage. Forgotten on reload. */
const pickedFiles = new Map<string, PickedFile>()

/** Give a path to a picked file, to handle it in the same way as files in the private storage */
export const registerPickedFile = (file: PickedFile): string => {
  const path = `${PICKED_ROOT}${uuid()}/${file.name}`
  pickedFiles.set(path, file)
  return path
}

/**
 * Make a file that is downloaded whenever it is written.
 * It stands for a file of the user in browsers that never let pages write to it.
 */
export const createDownloadedFile = (name: string, original?: File): PickedFile => {
  let file = original

  return {
    name,
    getFile: async () => {
      if (!file) throw new DOMException(`The file is not written yet: ${name}`, 'NotFoundError')
      return file
    },
    createWritable: async () => {
      // Movies are too large to be kept in memory
      const directory = await getDirectoryHandle(`${DOWNLOADS_ROOT}/${uuid()}`, { create: true })
      const handle = await directory.getFileHandle(name, { create: true })
      const writable = await handle.createWritable()
      return new WritableStream({
        write: (chunk) => writable.write(chunk),
        abort: (reason) => writable.abort(reason),
        close: async () => {
          await writable.close()
          file = await handle.getFile()
          download(file)
        },
      })
    },
  }
}

/** Remove what was written for downloads before the page was loaded */
export const clearDownloads = () => removeFile(DOWNLOADS_ROOT).catch(() => {})

const download = (file: File) => {
  const url = URL.createObjectURL(file)
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click()
  // The browser may start to read the file a while after the click
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

const getDirectoryHandle = async (path: string, options?: FileSystemGetDirectoryOptions) => {
  let directory = await navigator.storage.getDirectory()
  for (const name of path.split('/').filter(Boolean)) directory = await directory.getDirectoryHandle(name, options)
  return directory
}

const getFileHandle = async (path: string, options?: FileSystemGetFileOptions): Promise<PickedFile> => {
  if (path.startsWith(PICKED_ROOT)) {
    const handle = pickedFiles.get(path)
    if (!handle) throw new DOMException(`The file is no longer accessible: ${basename(path)}`, 'NotFoundError')
    return handle
  }
  const directory = await getDirectoryHandle(dirname(path), options)
  return directory.getFileHandle(basename(path), options)
}

const getFile = async (path: string) => (await getFileHandle(path)).getFile()

const createWritable = async (path: string): ReturnType<PickedFile['createWritable']> =>
  (await getFileHandle(path, { create: true })).createWritable()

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
  writeFile: (path, content) => writeBlob(path, new Blob([content])),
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
