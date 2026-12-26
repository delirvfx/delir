import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import './build-electron.ts'

/** Start the dev server of Next.js, and open it on Electron. Arguments are passed to Electron. */

const packageDir = join(import.meta.dirname, '../pkgs/delir')
const port = process.env.PORT ?? '5180'
const url = `http://localhost:${port}/`

const packageRequire = createRequire(join(packageDir, 'package.json'))
// `electron` exports the path of its executable
const electronPath: string = packageRequire('electron')

// Started without a package manager in between, which would leave the server running when it is killed
const server = spawn(process.execPath, [packageRequire.resolve('next/dist/bin/next'), 'dev', '--port', port], {
  cwd: packageDir,
  stdio: 'inherit',
})
const stopServer = () => server.kill()
process.on('exit', stopServer)
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => process.exit())
server.on('exit', (code) => process.exit(code ?? 1))

while (
  !(await fetch(url).then(
    (response) => response.ok,
    () => false,
  ))
) {
  await new Promise((resolve) => setTimeout(resolve, 200))
}

const electron = spawn(electronPath, ['.', ...process.argv.slice(2)], {
  cwd: packageDir,
  stdio: 'inherit',
  env: { ...process.env, ELECTRON_RENDERER_URL: url },
})
process.on('exit', () => electron.kill())
electron.on('exit', (code) => process.exit(code ?? 0))
