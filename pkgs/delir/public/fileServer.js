/* Service worker that serves files in the origin private file system as `/__files/<path>` */

const PREFIX = '/__files/'

const MIME_TYPES = {
  gif: 'image/gif',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  mov: 'video/quicktime',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  mpeg: 'audio/mpeg',
  ogg: 'audio/ogg',
  png: 'image/png',
  svg: 'image/svg+xml',
  wav: 'audio/wav',
  webm: 'video/webm',
  webp: 'image/webp',
}

const openFile = async (pathname) => {
  const names = pathname.slice(PREFIX.length).split('/').map(decodeURIComponent)
  const fileName = names.pop()
  let directory = await navigator.storage.getDirectory()
  for (const name of names) directory = await directory.getDirectoryHandle(name)
  return (await directory.getFileHandle(fileName)).getFile()
}

const serve = async (request) => {
  const { pathname } = new URL(request.url)
  const file = await openFile(pathname).catch(() => null)
  if (!file) return new Response(null, { status: 404 })

  // Media are read partially while seeking
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('Range') ?? '')
  const start = range ? Number(range[1]) : 0
  const end = range?.[2] ? Math.min(Number(range[2]), file.size - 1) : file.size - 1
  if (range && start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${file.size}` } })
  }

  return new Response(file.slice(start, end + 1), {
    status: range ? 206 : 200,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Length': String(end - start + 1),
      'Content-Type': MIME_TYPES[pathname.split('.').at(-1).toLowerCase()] ?? 'application/octet-stream',
      ...(range && { 'Content-Range': `bytes ${start}-${end}/${file.size}` }),
    },
  })
}

addEventListener('install', () => skipWaiting())
addEventListener('activate', (event) => event.waitUntil(clients.claim()))
addEventListener('message', (event) => {
  if (event.data === 'claim') event.waitUntil(clients.claim())
})
addEventListener('fetch', (event) => {
  const { origin, pathname } = new URL(event.request.url)
  if (origin === location.origin && pathname.startsWith(PREFIX)) event.respondWith(serve(event.request))
})
