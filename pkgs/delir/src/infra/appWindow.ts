import { isElectron } from './runtime'

/** Operations of the window drawn by the app. Browsers have their own controls. */
export const toggleMaximizeWindow = () => {
  if (isElectron) native.window.toggleMaximize()
}

export const subscribeDevToolsFocused = (callback: () => void): (() => void) =>
  isElectron ? native.window.onDevToolsFocused(callback) : () => {}

/** Quit the whole app. Available only on Electron. */
export const quitApp = () => native.window.quitApp()

/** Available only on Electron */
export const toggleDevTools = () => native.window.toggleDevTools()

/** What the app runs on, shown to the user */
export const getRuntimeDescription = () => {
  if (!isElectron) return navigator.userAgent
  const { electron, chrome, node } = native.app.versions
  return `Electron: ${electron} / Chromium: ${chrome} / Node.js: ${node}`
}
