import { assetFile } from '@/infra/assetFile'

/** Whether the media at the path saved in a project can be read */
export const isAssetAccessible = (path: string): Promise<boolean> =>
  // Media can be large, so only the first byte is read
  fetch(assetFile.resolveUrl(path), { headers: { Range: 'bytes=0-0' } }).then(
    (response) => response.ok,
    () => false,
  )
