import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { AppMenuItem, NativeApi, SerializedMenuItem } from './NativeApi'

const invoke =
  (channel: string) =>
  (...args: unknown[]): Promise<any> =>
    ipcRenderer.invoke(channel, ...args)

const subscribe = (channel: string, callback: (...args: any[]) => void) => {
  const listener = (_: unknown, ...args: unknown[]) => callback(...args)
  ipcRenderer.on(channel, listener)
  return () => void ipcRenderer.off(channel, listener)
}

let menuHandlers = new Map<string, () => void>()
subscribe('menu:clicked', (id: string) => menuHandlers.get(id)?.())

const api: NativeApi = {
  app: ipcRenderer.sendSync('app:info'),
  fs: {
    readFile: invoke('fs:readFile'),
    readTextFile: invoke('fs:readTextFile'),
    writeFile: invoke('fs:writeFile'),
    exists: invoke('fs:exists'),
    readDir: invoke('fs:readDir'),
    mkdir: invoke('fs:mkdir'),
    copyFile: invoke('fs:copyFile'),
    moveFile: invoke('fs:moveFile'),
    remove: invoke('fs:remove'),
    getPathForFile: (file) => webUtils.getPathForFile(file),
  },
  fileWriter: {
    open: invoke('fileWriter:open'),
    write: invoke('fileWriter:write'),
    close: invoke('fileWriter:close'),
  },
  archive: {
    zipDirectory: invoke('archive:zipDirectory'),
    unzip: invoke('archive:unzip'),
  },
  watcher: {
    watchDirectories: invoke('watcher:watchDirectories'),
    onDirectoriesChanged: (callback) => subscribe('watcher:changed', callback),
  },
  dialog: {
    showSaveDialog: invoke('dialog:showSaveDialog'),
    showOpenDialog: invoke('dialog:showOpenDialog'),
    showMessageBox: invoke('dialog:showMessageBox'),
  },
  shell: {
    openExternal: invoke('shell:openExternal'),
    openPath: invoke('shell:openPath'),
  },
  clipboard: {
    readText: invoke('clipboard:readText'),
    writeText: invoke('clipboard:writeText'),
  },
  menu: {
    setApplicationMenu: (menu) => {
      const handlers = new Map<string, () => void>()

      const serialize = ({ click, submenu, ...item }: AppMenuItem): SerializedMenuItem => {
        const id = click && String(handlers.size)
        if (id) handlers.set(id, click)
        return { ...item, id, submenu: submenu?.map(serialize) }
      }

      const template = menu.map(serialize)
      menuHandlers = handlers
      ipcRenderer.send('menu:setApplicationMenu', template)
    },
  },
  window: {
    toggleMaximize: () => ipcRenderer.send('window:toggleMaximize'),
    toggleDevTools: () => ipcRenderer.send('window:toggleDevTools'),
    quitApp: () => ipcRenderer.send('window:quitApp'),
    onDevToolsFocused: (callback) => subscribe('window:devToolsFocused', callback),
  },
}

contextBridge.exposeInMainWorld('native', api)
