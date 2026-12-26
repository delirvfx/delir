import { proxy } from 'valtio'

export interface Preference {
  editor: {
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
