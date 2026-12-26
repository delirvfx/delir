import { isElectron } from './runtime'

/** Open a URL in the user's default browser, because the app window must not navigate away */
export const openExternalUrl = async (url: string): Promise<void> => {
  if (isElectron) await native.shell.openExternal(url)
  else window.open(url, '_blank', 'noopener,noreferrer')
}
