/** Open a URL in the user's default browser, because the app window must not navigate away */
export const openExternalUrl = (url: string): Promise<void> => native.shell.openExternal(url)
