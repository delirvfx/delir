import { join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { net, protocol } from 'electron'

export const APP_URL = 'app://delir/'

/** Serve the exported page. It refers to its files by absolute paths, which `file://` can't resolve. */
export const handleAppProtocol = (rootDir: string) => {
  protocol.handle('app', (request) => {
    const { pathname } = new URL(request.url)
    const path = normalize(join(rootDir, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)))
    if (!path.startsWith(rootDir + sep)) return new Response(null, { status: 403 })
    return net.fetch(pathToFileURL(path).href)
  })
}
