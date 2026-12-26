import { electronAssetFile } from './assetFile.electron'
import { webAssetFile } from './assetFile.web'

describe('resolveUrl', () => {
  it.each([
    ['file:///Users/me/a b/#1 50%.mp4', 'delir-asset://local/Users/me/a%20b/%231%2050%25.mp4'],
    ['file://C:\\movies\\a.mp4', 'delir-asset://local/C%3A/movies/a.mp4'],
    ['https://example.com/a.png', 'https://example.com/a.png'],
  ])('Should convert %s on Electron', (path, expected) => {
    expect(electronAssetFile.resolveUrl(path)).toBe(expected)
  })

  it('Should convert paths in the private storage to URLs of the service worker', () => {
    expect(webAssetFile.resolveUrl('file:///assets/1/a b#.mp4')).toBe(
      `${location.origin}/__files/assets/1/a%20b%23.mp4`,
    )
  })
})
