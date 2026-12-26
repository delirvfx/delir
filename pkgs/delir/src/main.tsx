import * as Delir from '@delirvfx/core'
import Fleur, { withReduxDevTools } from '@fleur/fleur'
import { FleurContext } from '@fleur/react'
import { createRoot } from 'react-dom/client'

import '@/assets/styles/app.css'

import { ModalOwner } from '@/components/ModalOwner'
import * as EditorOps from '@/domain/Editor/operations'
import EditorStore from '@/domain/Editor/EditorStore'
import HistoryStore from '@/domain/History/HistoryStore'
import * as PreferenceOps from '@/domain/Preference/operations'
import PreferenceStore from '@/domain/Preference/PreferenceStore'
import ProjectStore from '@/domain/Project/ProjectStore'
import * as RendererOps from '@/domain/Renderer/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { Platform } from '@/utils/platform'
import { AppView } from '@/views/AppView/AppView'

document.body.classList.toggle('platform-mac', Platform.isMacOS)
document.body.classList.toggle('platform-win', Platform.isWindows)
document.body.classList.toggle('platform-linux', Platform.isLinux)

const app = new Fleur({
  stores: [EditorStore, ProjectStore, RendererStore, PreferenceStore, HistoryStore],
})
const context = withReduxDevTools(app.createContext(), { enableTimeTravel: false })
window.delir = context

await context.executeOperation(RendererOps.loadPlugins)
await context.executeOperation(PreferenceOps.restoreApplicationPreference)
await context.executeOperation(EditorOps.setActiveProject, { project: new Delir.Entity.Project({}) })
await context.executeOperation(RendererOps.watchDevelopmentPlugins)

// Replaces the loading message in index.html
createRoot(document.querySelector('#root')!).render(
  <FleurContext value={context}>
    <ModalOwner>
      <AppView />
    </ModalOwner>
  </FleurContext>,
)

if (__DEV__) {
  const { default: project } = await import('@/utils/Dev/ExampleProject1')

  await context.executeOperation(EditorOps.setActiveProject, { project })
  await context.executeOperation(EditorOps.changeActiveComposition, { compositionId: project.compositions[0].id })
}
