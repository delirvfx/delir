import { createRequire } from 'node:module'
import type { SharedTextureHandle } from 'electron'

/** How `openfx-host` tells where the picture is, which differs by the platform */
export type SurfaceReference =
  /** Global ID on macOS */
  | { type: 'ioSurface'; id: number }
  /** Handle on Windows, which `openfx-host` has already made valid in this process */
  | { type: 'ntHandle'; handle: string }
  /** File descriptor of `openfx-host` on Linux */
  | { type: 'dmaBuf'; fd: number; stride: number; offset: number; size: number; modifier: string }

export interface OpenedSurface {
  handle: SharedTextureHandle
  close(): void
}

/** Opens a surface that the process of the ID created. The receiver has to close it. */
export type OpenSurface = (reference: SurfaceReference, pid: number) => OpenedSurface

/** Functions exist only on the platform that needs them */
interface SurfaceAddon {
  openIOSurface(id: number): Buffer | null
  closeIOSurface(surface: Buffer): void
  openFd(pid: number, fd: number): number | null
  closeFd(fd: number): void
}

export const createSurfaceOpener = (addonPath: string): OpenSurface => {
  const loadAddon = (): SurfaceAddon => createRequire(import.meta.url)(addonPath)

  return (reference, pid) => {
    switch (reference.type) {
      case 'ioSurface': {
        const addon = loadAddon()
        const ioSurface = addon.openIOSurface(reference.id)
        if (!ioSurface) throw new Error('The picture drawn by the OpenFX plugin is not found')
        return { handle: { ioSurface }, close: () => addon.closeIOSurface(ioSurface) }
      }
      case 'ntHandle': {
        const ntHandle = Buffer.alloc(8)
        ntHandle.writeBigUInt64LE(BigInt(reference.handle))
        // Closed by `openfx-host`, together with the surface
        return { handle: { ntHandle }, close: () => {} }
      }
      case 'dmaBuf': {
        const addon = loadAddon()
        const { stride, offset, size, modifier } = reference
        const fd = addon.openFd(pid, reference.fd)
        if (fd === null) throw new Error('The picture drawn by the OpenFX plugin is not accessible')
        const planes = [{ fd, stride, offset, size }]
        return {
          handle: { nativePixmap: { planes, modifier, supportsZeroCopyWebGpuImport: false } },
          close: () => addon.closeFd(fd),
        }
      }
    }
  }
}
