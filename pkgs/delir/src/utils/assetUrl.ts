/** Convert a `file://` path saved in projects to the URL that the main process serves to the renderer */
export const resolveAssetUrl = (path: string): string => {
  if (!path.startsWith('file://')) return path

  // Saved paths are not percent-encoded, so `#`, `?` and `%` in file names have to be escaped here
  const segments = path.slice('file://'.length).replaceAll('\\', '/').split('/')
  return `delir-asset://local/${segments.filter(Boolean).map(encodeURIComponent).join('/')}`
}
