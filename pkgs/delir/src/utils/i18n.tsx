import get from 'lodash/get'
import { Fragment, type ReactNode, useMemo } from 'react'

type FlattenKeys<T> = {
  [K in keyof T & string]: T[K] extends object ? `${K}.${FlattenKeys<T[K]>}` : K
}[keyof T & string]

/** Texts of every language, `en` is the base of the keys */
type Localized = { en: object }

/** Dot-separated paths to the texts, such as `menu.file.save` */
export type TranslationKeys<T extends Localized> = FlattenKeys<T['en']>

interface Translate<T extends Localized> {
  (key: TranslationKeys<T>, params?: Record<string, string | number>): string
  /** Elements can be embedded into the text */
  (key: TranslationKeys<T>, params: Record<string, ReactNode>): ReactNode
}

/** Makes sure that every language has the same keys as `en` */
export const texts = <T extends Localized>(t: T & Record<keyof T, T['en']>): T => t

const findText = <T extends Localized>(texts: T, locale: keyof T, key: TranslationKeys<T>): string => {
  const text: unknown = get(texts[locale], key)
  if (typeof text === 'string') return text

  console.warn(`Missing translation key: ${key}`)
  return key
}

/** Resolve a translation to a plain string without React, replacing `{{param}}` with the parameters */
export const translateText = <T extends Localized>(
  texts: T,
  locale: keyof T,
  key: TranslationKeys<T>,
  params: Record<string, string | number> = {},
): string => findText(texts, locale, key).replace(/\{\{(.+?)\}\}/g, (_, name: string) => String(params[name] ?? ''))

export const useTranslation = <T extends Localized>(texts: T, locale: keyof T): Translate<T> =>
  useMemo(() => {
    const translate = (key: TranslationKeys<T>, params: Record<string, ReactNode> = {}): ReactNode => {
      const parts = findText(texts, locale, key)
        .split(/(\{\{.+?\}\}|<br ?\/>)/g)
        .map((part) => {
          if (/^<br ?\/>$/.test(part)) return <br />
          return part.startsWith('{{') && part.endsWith('}}') ? params[part.slice(2, -2)] : part
        })

      if (parts.every((part) => part == null || typeof part !== 'object')) return parts.join('')
      return parts.map((part, index) => <Fragment key={index}>{part}</Fragment>)
    }

    return translate as Translate<T>
  }, [texts, locale])
