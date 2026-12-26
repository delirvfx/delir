/** Convert a path of a file to the path of a URL. `#`, `?` and `%` are escaped, because they have a meaning in URLs. */
export const encodeFilePath = (filePath: string) =>
  filePath.replaceAll('\\', '/').split('/').filter(Boolean).map(encodeURIComponent).join('/')
