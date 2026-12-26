import { en } from './en'
import { ja } from './ja'

const collectKeys = (texts: object, prefix = ''): string[] =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === 'object' ? collectKeys(value, `${prefix}${key}.`) : `${prefix}${key}`,
  )

describe('locales', () => {
  it('Should have the same keys in every language', () => {
    expect(collectKeys(ja).toSorted()).toEqual(collectKeys(en).toSorted())
  })
})
