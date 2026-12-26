import { createRoot } from 'react-dom/client'

import '@/assets/styles/app.css'

import { ModalOwner } from '@/components/ModalOwner'
import { delir, initializeDelir } from '@/domain/delir'
import { changeActiveComposition, newProject } from '@/domain/Editor/operations'
import { restoreApplicationPreference } from '@/domain/Preference/operations'
import { loadPlugins, watchDevelopmentPlugins } from '@/domain/Renderer/operations'
import { Platform } from '@/utils/platform'
import { AppView } from '@/views/AppView/AppView'

document.body.classList.toggle('platform-mac', Platform.isMacOS)
document.body.classList.toggle('platform-win', Platform.isWindows)
document.body.classList.toggle('platform-linux', Platform.isLinux)

const root = createRoot(document.querySelector('#root')!)

const start = async () => {
  await initializeDelir()
  window.delir = delir

  await loadPlugins()
  await restoreApplicationPreference()
  newProject()
  await watchDevelopmentPlugins()

  // Replaces the loading message in index.html
  root.render(
    <ModalOwner>
      <AppView />
    </ModalOwner>,
  )

  if (__DEV__) {
    const { loadExampleProject } = await import('@/utils/Dev/ExampleProject1')
    changeActiveComposition(loadExampleProject(delir))
  }
}

start().catch((e) => {
  console.error(e)
  root.render(
    <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-sm">
      <p>Delirを起動できませんでした / Delir failed to start</p>
      <pre className="whitespace-pre-wrap text-muted-foreground">{e.message}</pre>
    </div>,
  )
})
