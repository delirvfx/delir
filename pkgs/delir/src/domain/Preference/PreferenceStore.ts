import { reducerStore } from '@fleur/fleur'
import _ from 'lodash'

import { PreferenceActions } from './actions'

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

export const defaultPreferance: Preference = {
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
}

export default reducerStore<Preference>('PreferenceStore', () => ({ ...defaultPreferance }))
  .listen(PreferenceActions.restorePreference, (draft, { preference }) => {
    _.merge(draft, preference)
  })
  .listen(PreferenceActions.changePreference, (draft, { patch }) => {
    _.merge(draft, patch)
  })
  .listen(PreferenceActions.changeDevelopPluginDirs, (draft, { dirs }) => {
    draft.develop.pluginDirs = dirs
  })
