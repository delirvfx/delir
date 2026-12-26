import _ from 'lodash'
import { join } from 'pathe'
import { delir } from '@/domain/delir'
import { NotificationTimeouts } from '@/domain/Editor/models'
import { notify } from '@/domain/Editor/operations'
import { watchDevelopmentPlugins } from '@/domain/Renderer/operations'
import { createDefaultPreference, type Language, preferenceState } from './preferenceState'
import { validateSchema } from './validation'

const preferencePath = join(native.app.paths.userData, 'preferences.json')

export const restoreApplicationPreference = async () => {
  if (!(await native.fs.exists(preferencePath))) {
    savePreferences()
    return
  }

  try {
    const preference = _.defaultsDeep(
      JSON.parse(await native.fs.readTextFile(preferencePath)),
      createDefaultPreference(),
    )
    const error = validateSchema(preference)
    if (error) throw error
    Object.assign(preferenceState, preference)
  } catch (e) {
    notify({
      title: 'App preference loading failed',
      message: `preferences.json invalid. Use initial preference instead.\n${e.message}`,
      level: 'error',
      timeout: NotificationTimeouts.error,
    })
  }

  delir.preview.setVolume(preferenceState.editor.audioVolume / 100)
  delir.preview.setIgnoreMissingEffect(preferenceState.renderer.ignoreMissingEffect)
}

const savePreferences = _.debounce(() => {
  native.fs.writeFile(preferencePath, JSON.stringify(preferenceState, null, 2)).catch(console.error)
}, 1000)

export const setDevPluginDirectories = async (dirs: string[]) => {
  preferenceState.develop.pluginDirs = [...new Set(dirs)]
  savePreferences()
  await watchDevelopmentPlugins()
}

export const setLanguage = (language: Language) => {
  preferenceState.editor.language = language
  savePreferences()
}

export const setAudioVolume = (volume: number) => {
  preferenceState.editor.audioVolume = volume
  delir.preview.setVolume(volume / 100)
  savePreferences()
}

export const setRendererIgnoreMissingEffectPreference = (ignore: boolean) => {
  preferenceState.renderer.ignoreMissingEffect = ignore
  delir.preview.setIgnoreMissingEffect(ignore)
  savePreferences()
}
