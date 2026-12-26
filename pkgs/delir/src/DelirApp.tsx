'use client'

import { type ReactNode, useEffect, useState } from 'react'
import { ModalOwner } from '@/components/ModalOwner'
import { delir, initializeDelir } from '@/domain/delir'
import { newProject, showWholeComposition } from '@/domain/Editor/operations'
import { restoreApplicationPreference } from '@/domain/Preference/operations'
import { loadPlugins, watchDevelopmentPlugins } from '@/domain/Renderer/operations'
import { isElectron } from '@/infra/runtime'
import { setupPlatform } from '@/infra/setup'
import { AppView } from '@/views/AppView/AppView'

const start = async () => {
  await setupPlatform()
  await initializeDelir()
  window.delir = delir

  await loadPlugins()
  await restoreApplicationPreference()
  newProject()
  await watchDevelopmentPlugins()

  if (process.env.NODE_ENV === 'development') {
    const { loadExampleProject } = await import('@/utils/Dev/ExampleProject1')
    showWholeComposition(loadExampleProject(delir))
  }
}

/** Shared by every mount, because the app can be initialized only once in a page */
let starting: Promise<void> | null = null

export const DelirApp = ({ loading }: { loading: ReactNode }) => {
  const [status, setStatus] = useState<'loading' | 'ready' | Error>('loading')

  useEffect(() => {
    starting ??= start()
    starting.then(
      () => setStatus('ready'),
      (e) => {
        console.error(e)
        setStatus(e)
      },
    )
  }, [])

  // Closing the tab discards the project, while Electron leaves it to the user
  useEffect(() => {
    if (isElectron || status !== 'ready') return

    const confirmLeaving = (e: BeforeUnloadEvent) => {
      if (delir.history.getState().canUndo) e.preventDefault()
    }
    window.addEventListener('beforeunload', confirmLeaving)
    return () => window.removeEventListener('beforeunload', confirmLeaving)
  }, [status])

  if (status === 'loading') return loading

  if (status instanceof Error) {
    return (
      <div data-selectable className="flex h-full flex-col items-center justify-center gap-2 p-8 text-sm">
        <p>Delirを起動できませんでした / Delir failed to start</p>
        <pre className="whitespace-pre-wrap text-muted-foreground">{status.message}</pre>
      </div>
    )
  }

  return (
    <ModalOwner>
      <AppView />
    </ModalOwner>
  )
}
