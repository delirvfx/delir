import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname } from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { protocol } from 'electron'

const MIME_TYPES: Record<string, string> = {
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.mpeg': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.webm': 'video/webm',
}

const CORS_HEADERS = { 'Access-Control-Allow-Origin': '*' }

/** Must be called before the app gets ready */
export const registerAssetScheme = () => {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'delir-asset',
      privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
    },
  ])
}

/**
 * Serve media files referred by projects as `delir-asset://local/<path>`.
 * `file://` is unusable from the dev server origin, and taints canvases that have to be encoded.
 */
export const handleAssetProtocol = () => {
  protocol.handle('delir-asset', async (request) => {
    const path = fileURLToPath(`file://${new URL(request.url).pathname}`)
    const mimeType = MIME_TYPES[extname(path).toLowerCase()]
    if (!mimeType) return new Response(null, { status: 403, headers: CORS_HEADERS })

    const file = await stat(path).catch(() => null)
    if (!file?.isFile()) return new Response(null, { status: 404, headers: CORS_HEADERS })

    // Chromium can't seek a video without range responses
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('Range') ?? '')
    const start = range ? Number(range[1]) : 0
    const end = range?.[2] ? Math.min(Number(range[2]), file.size - 1) : file.size - 1

    if (range && start > end) {
      return new Response(null, { status: 416, headers: { ...CORS_HEADERS, 'Content-Range': `bytes */${file.size}` } })
    }

    const body = file.size === 0 ? null : (Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream)
    return new Response(body, {
      status: range ? 206 : 200,
      headers: {
        ...CORS_HEADERS,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(end - start + 1),
        'Content-Type': mimeType,
        ...(range && { 'Content-Range': `bytes ${start}-${end}/${file.size}` }),
      },
    })
  })
}
