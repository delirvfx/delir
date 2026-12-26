import { resolveAssetUrl } from './assetUrl'

describe('resolveAssetUrl', () => {
  it.each([
    ['file:///Users/me/a b/#1 50%.mp4', 'delir-asset://local/Users/me/a%20b/%231%2050%25.mp4'],
    ['file://C:\\movies\\a.mp4', 'delir-asset://local/C%3A/movies/a.mp4'],
    ['https://example.com/a.png', 'https://example.com/a.png'],
  ])('Should convert %s', (path, expected) => {
    expect(resolveAssetUrl(path)).toBe(expected)
  })
})
