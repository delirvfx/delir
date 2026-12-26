import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process'
import { type FileHandle, mkdir, mkdtemp, open, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import type { OpenFxManifest } from './manifest'
import type { SurfaceReference } from './surface'

export interface OpenFxRenderRequest {
  effect: string
  instance: number
  time: number
  duration: number
  framerate: number
  width: number
  height: number
  channelOrder: 'rgba' | 'bgra'
  values: number[]
  texts: string[]
  /** Index of the surface to draw into */
  surface: number
}

export interface OpenFxPicture {
  surface: SurfaceReference
  /** Process that has the surface */
  pid: number
}

type Reply =
  | { type: 'loaded'; effects: OpenFxManifest[]; errors: string[] }
  | { type: 'rendered'; surface: SurfaceReference }
  | { type: 'error'; message: string }

interface RunningHost {
  process: ChildProcessWithoutNullStreams
  frames: FileHandle
  effects: OpenFxManifest[]
  errors: string[]
}

const REPLY_PREFIX = '@openfx-host '
/** Plugins that take longer than this are regarded as frozen */
const TIMEOUT_MS = 60_000
/** Effects that made the process exit this many times in a row are not applied until the app is started again */
const MAX_CRASHES = 3

class CrashException extends Error {}

/** The process that runs OpenFX plugins. It is started again after a plugin crashed it. */
export class OpenFxHost {
  private running: Promise<RunningHost> | null = null
  private lastRequest: Promise<unknown> = Promise.resolve()
  private waiting: PromiseWithResolvers<Reply> | null = null
  private readonly crashes = new Map<string, number>()

  constructor(
    private readonly executablePath: string,
    private readonly stateDir: string,
  ) {}

  public async load(): Promise<{ effects: OpenFxManifest[]; errors: string[] }> {
    const { effects, errors } = await this.start()
    return { effects, errors }
  }

  /** Apply an effect to the pixels, and resolve to where the result is */
  public render(request: OpenFxRenderRequest, pixels: Uint8Array): Promise<OpenFxPicture> {
    const rendering = this.lastRequest.then(() =>
      this.tryRender(request, pixels).catch((e) => {
        // The crash can have been caused by another effect in the same process, or by chance
        if (e instanceof CrashException) return this.tryRender(request, pixels)
        throw e
      }),
    )
    this.lastRequest = rendering.catch(() => {})
    return rendering
  }

  private async tryRender(request: OpenFxRenderRequest, pixels: Uint8Array): Promise<OpenFxPicture> {
    const crashes = this.crashes.get(request.effect) ?? 0
    if (crashes >= MAX_CRASHES) {
      throw new Error('The OpenFX plugin was stopped because it crashed repeatedly. Restart Delir to use it again.')
    }

    const host = await this.start()
    await host.frames.write(pixels, 0, pixels.byteLength, 0)
    const reply = await this.request(host.process, { type: 'render', ...request }).catch((e) => {
      this.crashes.set(request.effect, crashes + 1)
      throw e
    })
    this.crashes.delete(request.effect)
    if (reply.type !== 'rendered') throw new Error(reply.type === 'error' ? reply.message : 'Unexpected reply')
    return { surface: reply.surface, pid: host.process.pid! }
  }

  private start(): Promise<RunningHost> {
    this.running ??= this.launch().catch((e) => {
      this.running = null
      throw e
    })
    return this.running
  }

  private async launch(): Promise<RunningHost> {
    await mkdir(this.stateDir, { recursive: true })
    const framesDir = await mkdtemp(join(tmpdir(), 'delir-openfx-'))
    const framesPath = join(framesDir, 'frames')
    const frames = await open(framesPath, 'w+', 0o600)

    const child = spawn(this.executablePath)
    child.on('error', (e) => this.waiting?.reject(e))
    child.on('exit', (code, signal) => {
      this.running = null
      // Windows can't remove the file while it is open
      void frames.close().then(() => rm(framesDir, { recursive: true, force: true }))
      this.waiting?.reject(new CrashException(`The OpenFX plugin crashed (${signal ?? code})`))
    })
    // Writing fails when the process exited, which is reported by the event above
    child.stdin.on('error', () => {})
    child.stderr.on('data', (data) => console.warn(`[openfx-host] ${String(data).trimEnd()}`))
    createInterface(child.stdout).on('line', (line) => {
      const start = line.indexOf(REPLY_PREFIX)
      if (start !== -1) this.waiting?.resolve(JSON.parse(line.slice(start + REPLY_PREFIX.length)))
    })

    try {
      const reply = await this.request(child, {
        type: 'load',
        frames: framesPath,
        stateDir: this.stateDir,
        appPid: process.pid,
      })
      if (reply.type !== 'loaded') throw new Error(reply.type === 'error' ? reply.message : 'Unexpected reply')
      return { process: child, frames, effects: reply.effects, errors: reply.errors }
    } finally {
      // Both sides have opened the file, so nothing remains even if either of them crashes
      if (process.platform !== 'win32') await rm(framesDir, { recursive: true, force: true })
    }
  }

  private async request(child: ChildProcessWithoutNullStreams, request: object): Promise<Reply> {
    this.waiting = Promise.withResolvers()
    const timer = setTimeout(() => child.kill('SIGKILL'), TIMEOUT_MS)
    child.stdin.write(`${JSON.stringify(request)}\n`)
    try {
      return await this.waiting.promise
    } finally {
      clearTimeout(timer)
      this.waiting = null
    }
  }
}
