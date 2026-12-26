import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { ExternalEffectRequest } from '@delirvfx/core2/plugin'
import { app, ipcMain, type MessageEvent, sharedTexture, type WebContents } from 'electron'
import type { OpenFxPlugins } from '../NativeApi'
import { createParamValues, createPluginSource, createProcessorId, type OpenFxManifest } from './manifest'
import { OpenFxHost } from './OpenFxHost'
import { createSurfaceOpener } from './surface'
import { SurfacePool } from './SurfacePool'

/** Executables can't be started inside of the archive of the app */
const binaryDir = import.meta.dirname.replace('app.asar', 'app.asar.unpacked')

export const registerOpenFxHandlers = () => {
  const executablePath = join(binaryDir, process.platform === 'win32' ? 'openfx-host.exe' : 'openfx-host')
  if (!existsSync(executablePath)) {
    ipcMain.handle('openfx:loadPlugins', (): OpenFxPlugins => ({ plugins: [], errors: [] }))
    return
  }

  const host = new OpenFxHost(executablePath, join(app.getPath('userData'), 'openfx'))
  const surfaces = new SurfacePool(createSurfaceOpener(join(binaryDir, 'openfx-surface.node')))
  const manifests = new Map<string, OpenFxManifest>()
  const instances = new Map<string, number>()

  ipcMain.handle('openfx:loadPlugins', async (): Promise<OpenFxPlugins> => {
    const { effects, errors } = await host.load()
    for (const manifest of effects) manifests.set(createProcessorId(manifest), manifest)
    return { plugins: effects.map(createPluginSource), errors }
  })

  ipcMain.on('openfx:connect', ({ sender, ports: [port] }, connectionId: number) => {
    port.on('message', ({ data }: MessageEvent) => {
      const request: ExternalEffectRequest = data
      const target = { connectionId, requestId: request.requestId }
      apply(sender, request, target).catch((e) => {
        if (!sender.isDestroyed()) sender.send('openfx:failed', target, e.message)
      })
    })
    port.on('close', () => {
      if (!sender.isDestroyed()) sender.send('openfx:disconnected', connectionId)
    })
    port.start()
  })

  const apply = async (
    sender: WebContents,
    { processor, effectId, params, pixels, requestId: _, ...request }: ExternalEffectRequest,
    target: { connectionId: number; requestId: number },
  ) => {
    const manifest = manifests.get(processor)
    if (!manifest) throw new Error(`Missing OpenFX plugin ${processor}`)
    const instance = instances.get(effectId) ?? instances.size + 1
    instances.set(effectId, instance)

    const slot = await surfaces.borrow()
    let texture: Electron.SharedTextureImported
    try {
      const { surface, pid } = await host.render(
        { ...request, ...createParamValues(manifest, params), effect: manifest.id, instance, surface: slot.index },
        pixels,
      )
      const { width, height } = request
      texture = sharedTexture.importSharedTexture({
        textureInfo: {
          codedSize: { width, height },
          pixelFormat: 'bgra',
          handle: surfaces.getHandle(slot, surface, pid),
        },
        allReferencesReleased: () => surfaces.giveBack(slot),
      })
    } catch (e) {
      surfaces.giveBack(slot)
      throw e
    }
    try {
      await sharedTexture.sendSharedTexture({ frame: sender.mainFrame, importedSharedTexture: texture }, target)
    } finally {
      texture.release()
    }
  }
}
