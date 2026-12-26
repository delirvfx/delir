/** Whether the app runs on Electron, where the preload script exposes `window.native`. Otherwise it is in a browser. */
export const isElectron = 'native' in globalThis
