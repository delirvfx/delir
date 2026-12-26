// @vitest-environment node
import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { OpenFxHost, type OpenFxRenderRequest } from './OpenFxHost'

const request = { effect: 'test', surface: 0 } as OpenFxRenderRequest

/** Exits on the given renders, which are counted over processes */
const createFakeHost = (crashingRenders: number[], logPath: string) => `#!${process.execPath}
const { appendFileSync, readFileSync } = require('node:fs')
const reply = (message) => console.log('@openfx-host ' + JSON.stringify(message))
require('node:readline').createInterface(process.stdin).on('line', (line) => {
  if (JSON.parse(line).type === 'load') return reply({ type: 'loaded', effects: [], errors: [] })
  appendFileSync(${JSON.stringify(logPath)}, 'r')
  const count = readFileSync(${JSON.stringify(logPath)}, 'utf8').length
  if (${JSON.stringify(crashingRenders)}.includes(count)) process.exit(1)
  console.log('printed by a plugin')
  reply({ type: 'rendered', surface: { type: 'ioSurface', id: count } })
})
`

// Windows can't execute scripts by their first line
describe.skipIf(process.platform === 'win32')('OpenFxHost', () => {
  let dir: string
  const start = async (crashingRenders: number[]) => {
    const executable = join(dir, 'host')
    await writeFile(executable, createFakeHost(crashingRenders, join(dir, 'log')))
    await chmod(executable, 0o755)
    return new OpenFxHost(executable, join(dir, 'state'))
  }

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'openfx-host-spec-'))
  })
  afterEach(() => rm(dir, { recursive: true }))

  it('tries once more after a crash', async () => {
    const host = await start([1])
    expect((await host.render(request, new Uint8Array(4))).surface).toEqual({ type: 'ioSurface', id: 2 })
  })

  it('recovers from a failure on the next render', async () => {
    const host = await start([1, 2])
    await expect(host.render(request, new Uint8Array(4))).rejects.toThrow('crashed (1)')
    await expect(host.render(request, new Uint8Array(4))).resolves.toBeDefined()
  })

  it('stops to run a plugin that crashes repeatedly', async () => {
    const host = await start([1, 2, 3])
    await expect(host.render(request, new Uint8Array(4))).rejects.toThrow('crashed (1)')
    await expect(host.render(request, new Uint8Array(4))).rejects.toThrow('crashed repeatedly')
    expect(await readFile(join(dir, 'log'), 'utf8')).toBe('rrr')
    await expect(host.render({ ...request, effect: 'other' }, new Uint8Array(4))).resolves.toBeDefined()
  })
})
