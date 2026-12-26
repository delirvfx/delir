import { proxy } from 'valtio'

export type Language = 'ja' | 'en'

export interface Preference {
  editor: {
    language: Language
    /** Audio volume of 0 to 100 */
    audioVolume: number
  }
  develop: {
    pluginDirs: string[]
  }
  renderer: {
    ignoreMissingEffect: boolean
  }
}

export const createDefaultPreference = (): Preference => ({
  editor: {
    language: navigator.language.startsWith('ja') ? 'ja' : 'en',
    audioVolume: 100,
  },
  develop: {
    pluginDirs: [],
  },
  renderer: {
    ignoreMissingEffect: false,
  },
})

export const preferenceState = proxy<Preference>(createDefaultPreference())
