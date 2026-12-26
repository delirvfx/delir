/** Convert a `file://` path saved in projects to a part of URLs. Saved paths are not percent-encoded, so `#`, `?` and `%` in file names have to be escaped here */
export const encodeAssetPath = (path: string) =>
  path.slice('file://'.length).replaceAll('\\', '/').split('/').filter(Boolean).map(encodeURIComponent).join('/')
