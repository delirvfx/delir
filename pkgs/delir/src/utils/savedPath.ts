/**
 * Whether the path saved in a project points to a file of the computer or the browser it was saved on.
 * Paths of the other environment also have to be resolved to URLs of the file server, which responds that
 * the file is missing. Fetching an unsupported scheme looks like a network error, which is retried endlessly.
 */
export const isLocalPath = (savedPath: string) => /^(file|delir-assets):\/\//.test(savedPath)

export const removeScheme = (savedPath: string) => savedPath.replace(/^[a-z-]+:\/\//, '')
