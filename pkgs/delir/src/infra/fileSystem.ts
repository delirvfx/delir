import type { StreamTargetChunk } from '@ragg/deream'
import { basename } from 'pathe'
import { electronFileSystem } from './fileSystem.electron'
import { webFileSystem } from './fileSystem.web'
import { isElectron } from './runtime'

/**
 * Files addressed by absolute paths.
 * In browsers, paths point to the private storage of the app or to files picked by the user.
 */
export interface FileSystem {
  readFile: (path: string) => Promise<Uint8Array<ArrayBuffer>>
  readTextFile: (path: string) => Promise<string>
  writeFile: (path: string, content: string | Uint8Array<ArrayBuffer>) => Promise<void>
  exists: (path: string) => Promise<boolean>
  createDirectory: (path: string) => Promise<void>
  copyFile: (src: string, dest: string) => Promise<void>
  moveFile: (src: string, dest: string) => Promise<void>
  remove: (path: string) => Promise<void>
  /** Write a file without keeping the whole of it in memory. The file is discarded when the stream is aborted. */
  openWritable: (path: string) => Promise<WritableStream<StreamTargetChunk>>
  zipDirectory: (srcDir: string, destPath: string) => Promise<void>
  unzip: (srcPath: string, destDir: string) => Promise<void>
}

export const fileSystem: FileSystem = isElectron ? electronFileSystem : webFileSystem

/** Whether files can be placed next to a file the user picked. Browsers give access only to the picked file. */
export const canAccessSiblingFiles = isElectron

/** Path that makes sense to the user */
export const getDisplayPath = (path: string) => (isElectron ? path : basename(path))
