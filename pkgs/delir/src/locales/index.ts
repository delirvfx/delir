import { useSnapshot } from 'valtio'
import { preferenceState } from '@/domain/Preference/preferenceState'
import { type TranslationKeys, texts, translateText, useTranslation as useTranslationOf } from '@/utils/i18n'
import { en } from './en'
import { ja } from './ja'

const appTexts = texts({ en, ja })

export type LocalizeKeys = TranslationKeys<typeof appTexts>

/** Follows the language of the preferences */
export const useTranslation = () => useTranslationOf(appTexts, useSnapshot(preferenceState).editor.language)

/** Translate outside of React, in the language at the time of the call */
export const translate = (key: LocalizeKeys, params?: Record<string, string | number>) =>
  translateText(appTexts, preferenceState.editor.language, key, params)
