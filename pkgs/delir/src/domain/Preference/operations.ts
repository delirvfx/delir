import { operation, type OperationContext } from '@fleur/fleur'
import _ from 'lodash'
import { join } from 'pathe'

import { NotificationTimeouts } from '@/domain/Editor/models'
import * as EditorOps from '../Editor/operations'
import { RendererActions } from '../Renderer/actions'
import * as RendererOps from '../Renderer/operations'
import { PreferenceActions } from './actions'
import { defaultPreferance, type Language, type Preference } from './PreferenceStore'
import { getAllPreferences } from './selectors'
import { validateSchema } from './validation'

const preferencePath = join(native.app.paths.userData, 'preferences.json')

export const restoreApplicationPreference = operation(async (context) => {
  if (!(await native.fs.exists(preferencePath))) {
    await context.executeOperation(savePreferences)
    return
  }

  const json = await native.fs.readTextFile(preferencePath)

  let preference: Preference
  try {
    preference = _.defaultsDeep(JSON.parse(json), defaultPreferance)
  } catch {
    context.executeOperation(EditorOps.notify, {
      title: 'App preference loading failed',
      message: 'preferences.json invalid. Use initial preference instead.',
      level: 'error',
      timeout: NotificationTimeouts.error,
    })

    return
  }

  const error = validateSchema(preference)

  if (error) {
    context.executeOperation(EditorOps.notify, {
      title: 'App preference loading failed',
      message: `preferences.json invalid. Use initial preference instead.\n${error.message}`,
      level: 'error',
      timeout: NotificationTimeouts.error,
    })

    return
  }

  context.dispatch(RendererActions.setAudioVolume, { volume: preference.editor.audioVolume })
  context.dispatch(PreferenceActions.restorePreference, { preference })
})

export const savePreferences = (() => {
  let timeout: ReturnType<typeof setTimeout> | undefined

  const executeSave = async (context: OperationContext) => {
    const preference = getAllPreferences(context.getStore)
    await native.fs.writeFile(preferencePath, JSON.stringify(preference, null, 2)).catch(console.error)
  }

  return operation(async (context) => {
    clearTimeout(timeout)
    timeout = setTimeout(executeSave, 1000, context)
  })
})()

export const setDevPluginDirectories = operation(async ({ executeOperation, dispatch }, dirs: string[]) => {
  await executeOperation(RendererOps.watchDevelopmentPlugins.dispose)
  dispatch(PreferenceActions.changeDevelopPluginDirs, { dirs: [...new Set(dirs)] })
  await executeOperation(RendererOps.watchDevelopmentPlugins)
})

export const setLanguage = operation(async (context, language: Language) => {
  context.dispatch(PreferenceActions.changePreference, {
    patch: {
      editor: { language },
    },
  })
  await context.executeOperation(savePreferences)
})

export const setAudioVolume = operation(async (context, volume: number) => {
  context.dispatch(PreferenceActions.changePreference, {
    patch: {
      editor: { audioVolume: volume },
    },
  })

  context.dispatch(RendererActions.setAudioVolume, { volume })
  await context.executeOperation(savePreferences)
})

export const setRendererIgnoreMissingEffectPreference = operation(async (context, { ignore }: { ignore: boolean }) => {
  context.dispatch(PreferenceActions.changePreference, {
    patch: { renderer: { ignoreMissingEffect: ignore } },
  })
  await context.executeOperation(savePreferences)
})
