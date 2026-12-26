import type { StoreGetter } from '@fleur/fleur'
import { useStore } from '@fleur/react'
import { getLanguage } from '@/domain/Preference/selectors'
import { type TranslationKeys, texts, translateText, useTranslation as useTranslationOf } from '@/utils/i18n'
import { en } from './en'
import { ja } from './ja'

const appTexts = texts({ en, ja })

export type LocalizeKeys = TranslationKeys<typeof appTexts>

/** Follows the language of the preferences */
export const useTranslation = () => useTranslationOf(appTexts, useStore(getLanguage))

/** Translate outside of React, in the language at the time of the call */
export const translate = (getStore: StoreGetter, key: LocalizeKeys, params?: Record<string, string | number>) =>
  translateText(appTexts, getLanguage(getStore), key, params)
