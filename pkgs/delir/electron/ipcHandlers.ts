import { createWriteStream } from 'node:fs'
import {
  access,
  copyFile,
  type FileHandle,
  mkdir,
  open,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { ZipArchive } from 'archiver'
import { type FSWatcher, watch } from 'chokidar'
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  type MenuItemConstructorOptions,
  type MessageBoxOptions,
  type OpenDialogOptions,
  type SaveDialogOptions,
  shell,
  type WebContents,
} from 'electron'
import unzipper from 'unzipper'
import type { AppInfo, DirEntry, SerializedMenuItem } from './NativeApi'

const WATCH_AGGREGATE_MS = 1000

export const registerIpcHandlers = () => {
  ipcMain.on('app:info', (event) => {
    event.returnValue = getAppInfo()
  })

  registerFileHandlers()
  registerFileWriterHandlers()
  registerArchiveHandlers()
  registerWatcherHandlers()
  registerShellHandlers()
}

const getAppInfo = (): AppInfo => ({
  platform: process.platform,
  isDev: !app.isPackaged,
  versions: {
    app: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
  paths: {
    userData: app.getPath('userData'),
    appData: app.getPath('appData'),
    temp: app.getPath('temp'),
    builtinPlugins: join(import.meta.dirname, '../plugins'),
  },
})

const registerFileHandlers = () => {
  ipcMain.handle('fs:readFile', (_, path: string) => readFile(path))
  ipcMain.handle('fs:readTextFile', (_, path: string) => readFile(path, 'utf8'))
  ipcMain.handle('fs:writeFile', (_, path: string, content: string | Uint8Array) => writeFile(path, content))
  ipcMain.handle('fs:exists', (_, path: string) =>
    access(path).then(
      () => true,
      () => false,
    ),
  )
  ipcMain.handle('fs:readDir', async (_, path: string): Promise<DirEntry[]> => {
    const entries = await readdir(path, { withFileTypes: true })
    return entries.map((entry) => ({
      name: entry.name,
      path: join(path, entry.name),
      isDirectory: entry.isDirectory(),
    }))
  })
  ipcMain.handle('fs:mkdir', async (_, path: string) => {
    await mkdir(path, { recursive: true })
  })
  ipcMain.handle('fs:copyFile', (_, src: string, dest: string) => copyFile(src, dest))
  ipcMain.handle('fs:moveFile', async (_, src: string, dest: string) => {
    try {
      await rename(src, dest)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EXDEV') throw e
      await copyFile(src, dest)
      await rm(src)
    }
  })
  ipcMain.handle('fs:remove', (_, path: string) => rm(path, { recursive: true, force: true }))
}

const registerFileWriterHandlers = () => {
  const files = new Map<number, FileHandle>()
  let nextId = 0

  const getFile = (id: number) => {
    const file = files.get(id)
    if (!file) throw new Error(`File writer ${id} is not opened`)
    return file
  }

  ipcMain.handle('fileWriter:open', async (_, path: string) => {
    const id = nextId++
    files.set(id, await open(path, 'w'))
    return id
  })
  ipcMain.handle('fileWriter:write', async (_, id: number, data: Uint8Array, position: number) => {
    const file = getFile(id)
    let written = 0

    while (written < data.byteLength) {
      const { bytesWritten } = await file.write(data, written, data.byteLength - written, position + written)
      written += bytesWritten
    }
  })
  ipcMain.handle('fileWriter:close', async (_, id: number) => {
    await getFile(id).close()
    files.delete(id)
  })
}

const registerArchiveHandlers = () => {
  ipcMain.handle('archive:zipDirectory', async (_, srcDir: string, destPath: string) => {
    const archive = new ZipArchive({ zlib: { level: 9 } })
    const written = pipeline(archive, createWriteStream(destPath))
    archive.directory(srcDir, false)
    await Promise.all([archive.finalize(), written])
  })
  ipcMain.handle('archive:unzip', async (_, srcPath: string, destDir: string) => {
    const archive = await unzipper.Open.file(srcPath)
    await archive.extract({ path: destDir })
  })
}

const registerWatcherHandlers = () => {
  let watcher: FSWatcher | null = null
  let timer: NodeJS.Timeout | undefined

  const notify = (sender: WebContents, dirs: string[]) => {
    if (!sender.isDestroyed()) sender.send('watcher:changed', dirs)
  }

  ipcMain.handle('watcher:watchDirectories', async (event, dirs: string[]) => {
    clearTimeout(timer)
    await watcher?.close()
    watcher = null
    if (dirs.length === 0) return

    const changedDirs = new Set<string>()
    watcher = watch(dirs, { ignoreInitial: true })
    watcher.on('all', (_, path) => {
      const owner = dirs.find((dir) => !relative(dir, path).startsWith(`..${sep}`))
      if (!owner) return

      changedDirs.add(owner)
      clearTimeout(timer)
      timer = setTimeout(() => {
        notify(event.sender, [...changedDirs])
        changedDirs.clear()
      }, WATCH_AGGREGATE_MS)
    })
  })
}

const registerShellHandlers = () => {
  ipcMain.handle('dialog:showSaveDialog', async (event, options: SaveDialogOptions) => {
    const result = await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender)!, options)
    return result.canceled ? null : result.filePath
  })
  ipcMain.handle('dialog:showOpenDialog', async (event, options: OpenDialogOptions) => {
    const result = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender)!, options)
    return result.filePaths
  })
  ipcMain.handle('dialog:showMessageBox', async (event, options: MessageBoxOptions) => {
    const result = await dialog.showMessageBox(BrowserWindow.fromWebContents(event.sender)!, options)
    return result.response
  })
  ipcMain.handle('shell:openExternal', async (_, url: string) => {
    if (!/^(https?|mailto):/.test(url)) throw new Error(`Refused to open ${url}`)
    await shell.openExternal(url)
  })
  ipcMain.handle('shell:openPath', async (_, path: string) => {
    const error = await shell.openPath(path)
    if (error) throw new Error(error)
  })
  ipcMain.handle('clipboard:readText', () => clipboard.readText())
  ipcMain.handle('clipboard:writeText', (_, text: string) => clipboard.writeText(text))

  ipcMain.on('menu:setApplicationMenu', (event, items: SerializedMenuItem[]) => {
    const toTemplate = ({ id, submenu, ...item }: SerializedMenuItem): MenuItemConstructorOptions => ({
      ...item,
      ...(submenu && { submenu: submenu.map(toTemplate) }),
      ...(id && { click: () => event.sender.send('menu:clicked', id) }),
    })
    Menu.setApplicationMenu(Menu.buildFromTemplate(items.map(toTemplate)))
  })
  ipcMain.on('window:toggleDevTools', (event) => event.sender.toggleDevTools())
  ipcMain.on('window:quitApp', () => app.quit())
  ipcMain.on('window:toggleMaximize', (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    if (window?.isMaximized()) window.unmaximize()
    else window?.maximize()
  })
}
