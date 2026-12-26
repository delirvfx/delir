import { electronAssetFile } from './assetFile.electron'
import { webAssetFile } from './assetFile.web'

describe('resolveUrl', () => {
  it.each([
    ['file:///Users/me/a b/#1 50%.mp4', 'local-file://local/Users/me/a%20b/%231%2050%25.mp4'],
    ['file://C:\\movies\\a.mp4', 'local-file://local/C%3A/movies/a.mp4'],
    ['https://example.com/a.png', 'https://example.com/a.png'],
  ])('Should convert %s on Electron', (path, expected) => {
    expect(electronAssetFile.resolveUrl(path)).toBe(expected)
  })

  it('Should convert paths in the private storage to URLs of the service worker', () => {
    expect(webAssetFile.resolveUrl('delir-assets://1/a b#.mp4')).toBe(
      `${location.origin}/__files/assets/1/a%20b%23.mp4`,
    )
  })
})

describe('Files of the other environment', () => {
  it('Should be requested to the file server, to be told that they are missing', () => {
    expect(webAssetFile.resolveUrl('file:///Users/me/a.mp4')).toBe(`${location.origin}/__files/Users/me/a.mp4`)
    expect(electronAssetFile.resolveUrl('delir-assets://1/a.mp4')).toBe('local-file://local/1/a.mp4')
  })
})

describe('Saved paths', () => {
  it.each([
    ['Electron', electronAssetFile, '/Users/me/a b#.mp4', 'file:///Users/me/a b#.mp4'],
    ['browsers', webAssetFile, '/assets/1/a b#.mp4', 'delir-assets://1/a b#.mp4'],
  ])('Should be converted from and to paths of the file system on %s', (_, assetFile, filePath, savedPath) => {
    expect(assetFile.toSavedPath(filePath)).toBe(savedPath)
    expect(assetFile.toFilePath(savedPath)).toBe(filePath)
  })

  it('Should not be regarded as a file of the other environment', () => {
    expect(webAssetFile.toFilePath('file:///Users/me/a.mp4')).toBeNull()
    expect(electronAssetFile.toFilePath('delir-assets://1/a.mp4')).toBeNull()
  })
})
