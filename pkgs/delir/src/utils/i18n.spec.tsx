import { renderToStaticMarkup } from 'react-dom/server'
import { texts, translateText, useTranslation } from './i18n'

const testTexts = texts({
  en: { file: { saved: 'Saved {{name}}', help: 'Read {{link}}<br/>first' } },
  ja: { file: { saved: '{{name}}を保存しました', help: '{{link}}を<br/>読んでください' } },
})

const Help = () => useTranslation(testTexts, 'ja')('file.help', { link: <a href="#guide">ガイド</a> })

const SavedType = () => typeof useTranslation(testTexts, 'en')('file.saved', { name: 1 })

describe('i18n', () => {
  it('Should translate into the specified language with parameters', () => {
    expect(translateText(testTexts, 'en', 'file.saved', { name: 'a.delir' })).toBe('Saved a.delir')
    expect(translateText(testTexts, 'ja', 'file.saved', { name: 'a.delir' })).toBe('a.delirを保存しました')
  })

  it('Should embed elements into the text', () => {
    expect(renderToStaticMarkup(<Help />)).toBe('<a href="#guide">ガイド</a>を<br/>読んでください')
  })

  it('Should return a string when only strings are embedded', () => {
    expect(renderToStaticMarkup(<SavedType />)).toBe('string')
  })
})
