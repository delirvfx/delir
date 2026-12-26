import type {
  FileFilter,
  MenuItemConstructorOptions,
  MessageBoxOptions,
  OpenDialogOptions,
  SaveDialogOptions,
} from 'electron'

export type { FileFilter }

export interface AppInfo {
  platform: NodeJS.Platform
  isDev: boolean
  versions: { app: string; electron: string; chrome: string; node: string }
  paths: { userData: string; appData: string; temp: string; builtinPlugins: string }
}

export interface DirEntry {
  name: string
  path: string
  isDirectory: boolean
}

export interface AppMenuItem extends Pick<
  MenuItemConstructorOptions,
  'label' | 'type' | 'role' | 'accelerator' | 'enabled'
> {
  submenu?: AppMenuItem[]
  click?: () => void
}

/** `AppMenuItem` with its click handler replaced by an id, because functions can't cross IPC */
export interface SerializedMenuItem extends Omit<AppMenuItem, 'click' | 'submenu'> {
  id?: string
  submenu?: SerializedMenuItem[]
}

type Unsubscribe = () => void

/** Operations that need the main process, exposed to the renderer as `window.native` */
export interface NativeApi {
  app: AppInfo
  fs: {
    readFile(path: string): Promise<Uint8Array<ArrayBuffer>>
    readTextFile(path: string): Promise<string>
    writeFile(path: string, content: string | Uint8Array): Promise<void>
    exists(path: string): Promise<boolean>
    readDir(path: string): Promise<DirEntry[]>
    mkdir(path: string): Promise<void>
    copyFile(src: string, dest: string): Promise<void>
    /** Move a file, falling back to copy when the destination is on another volume */
    moveFile(src: string, dest: string): Promise<void>
    remove(path: string): Promise<void>
    /** Absolute path of a file dropped on the window or picked from `<input type="file">` */
    getPathForFile(file: File): string
  }
  fileWriter: {
    open(path: string): Promise<number>
    write(id: number, data: Uint8Array, position: number): Promise<void>
    close(id: number): Promise<void>
  }
  archive: {
    zipDirectory(srcDir: string, destPath: string): Promise<void>
    unzip(srcPath: string, destDir: string): Promise<void>
  }
  watcher: {
    /** Watch directories and get notified with the changed ones. Replaces the previous watch targets. */
    watchDirectories(dirs: string[]): Promise<void>
    onDirectoriesChanged(callback: (dirs: string[]) => void): Unsubscribe
  }
  dialog: {
    /** Resolves to null when cancelled */
    showSaveDialog(options: SaveDialogOptions): Promise<string | null>
    /** Resolves to an empty array when cancelled */
    showOpenDialog(options: OpenDialogOptions): Promise<string[]>
    /** Resolves to the index of the pressed button */
    showMessageBox(options: MessageBoxOptions): Promise<number>
  }
  shell: {
    openExternal(url: string): Promise<void>
    openPath(path: string): Promise<void>
  }
  clipboard: {
    readText(): Promise<string>
    writeText(text: string): Promise<void>
  }
  menu: {
    setApplicationMenu(menu: AppMenuItem[]): void
  }
  window: {
    toggleMaximize(): void
    toggleDevTools(): void
    /** Quit the whole app, not only this window */
    quitApp(): void
    onDevToolsFocused(callback: () => void): Unsubscribe
  }
}
