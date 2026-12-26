import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { app, BrowserWindow, protocol, shell } from 'electron'
import { APP_URL, handleAppProtocol } from './appProtocol'
import { handleAssetProtocol } from './assetProtocol'
import { registerIpcHandlers } from './ipcHandlers'
import { registerOpenFxHandlers } from './openfx/openfxHandlers'

const { values: args } = parseArgs({
  args: process.argv.slice(1),
  options: {
    dev: { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
    version: { type: 'boolean', short: 'v' },
  },
  // Chromium switches are also passed in argv
  strict: false,
})

if (args.help) {
  console.info(
    'Options:\n  --dev          Run development mode\n  -h, --help     Show command line help\n  -v, --version  Show version',
  )
  process.exit(0)
}

if (args.version) {
  console.info(`Delir ${app.getVersion()}`)
  process.exit(0)
}

// Must be called before the app gets ready, and only once
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
  {
    scheme: 'local-file',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
])

app.on('window-all-closed', () => app.quit())

// Electron emits `ready` only after this module has been evaluated, so it can't be awaited at the top level
app.whenReady().then(async () => {
  await mkdir(join(app.getPath('appData'), 'delir/plugins'), { recursive: true })

  handleAppProtocol(join(import.meta.dirname, '../out'))
  handleAssetProtocol()
  registerIpcHandlers()
  registerOpenFxHandlers()

  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    // The menu bar in the page doubles as the title bar
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: 14, y: 14 },
    // The same color as the header in the page
    titleBarOverlay: { color: '#2c2c2c', symbolColor: '#f4f4f5', height: 42 },
    autoHideMenuBar: true,
    backgroundColor: '#353535',
    webPreferences: {
      preload: join(import.meta.dirname, 'preload.cjs'),
      // Rendering and exporting must keep running while the window is in the background
      backgroundThrottling: false,
    },
  })

  window.webContents.on('devtools-focused', () => window.webContents.send('window:devToolsFocused'))

  // `window.native` must never be reachable from a remote page
  window.webContents.on('will-navigate', (event) => {
    if (new URL(event.url).origin !== new URL(window.webContents.getURL()).origin) event.preventDefault()
  })
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  if (args.dev) window.webContents.openDevTools()

  await window.loadURL(process.env.ELECTRON_RENDERER_URL ?? APP_URL)
})
