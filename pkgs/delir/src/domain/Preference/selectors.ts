import { selector } from '@fleur/fleur'
import PreferenceStore from './PreferenceStore'

export const getDevPluginDirs = selector((getState) => getState(PreferenceStore).develop.pluginDirs)

export const getLanguage = selector((getState) => getState(PreferenceStore).editor.language)

export const getAudioVolume = selector((getState) => getState(PreferenceStore).editor.audioVolume)

export const getAllPreferences = selector((getState) => getState(PreferenceStore))
