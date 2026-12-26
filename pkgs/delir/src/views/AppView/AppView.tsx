import { useEffect, useState } from 'react'
import { useSnapshot } from 'valtio'
import { Dialog } from '@/components/Dialog'
import { LiquidGlassFilter } from '@/components/LiquidGlassFilter'
import { Resizable } from '@/components/Resizable'
import { editorState } from '@/domain/Editor/editorState'
import { autoSaveProject, changePreferenceOpenState } from '@/domain/Editor/operations'
import { AssetsView } from '../AssetsView/AssetsView'
import { HomeView } from '../HomeView/HomeView'
import { NavigationView } from '../NavigationView/NavigationView'
import { Notifications } from '../Notifications/Notifications'
import { Preference } from '../Preference/Preference'
import { PreviewView } from '../PreviewView/PreviewView'
import { RenderingWaiter } from '../RenderingWaiter/RenderingWaiter'
import { Timeline } from '../Timeline/Timeline'
import { ProjectDropHandler } from './ProjectDropHandler'
import { ShortcutHandler } from './ShortcutHandler'

const AUTO_SAVE_INTERVAL_MS = 3 * 60 * 1000

export const AppView = () => {
  const { preferenceOpened } = useSnapshot(editorState)
  const [initialTimelineHeight] = useState(() => Math.round(window.innerHeight / 2))

  useEffect(() => {
    const timer = setInterval(autoSaveProject, AUTO_SAVE_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [])

  // Without this, dropping a file out of the drop areas navigates the window to the file
  useEffect(() => {
    const prevent = (e: DragEvent) => e.preventDefault()
    const events = ['dragenter', 'dragover', 'drop'] as const

    for (const event of events) window.addEventListener(event, prevent)
    return () => {
      for (const event of events) window.removeEventListener(event, prevent)
    }
  }, [])

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <LiquidGlassFilter />
      <ShortcutHandler />
      <ProjectDropHandler />
      <NavigationView />
      <main className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-32 flex-1">
          <Resizable
            dir="right"
            defaultSize={280}
            minSize={180}
            maxSize={640}
            showHandle={false}
            className="flex-none border-r border-border-dim"
          >
            <AssetsView />
          </Resizable>
          <div className="min-w-0 flex-1">
            <PreviewView />
          </div>
        </div>
        <Resizable
          dir="top"
          defaultSize={initialTimelineHeight}
          minSize={160}
          maxSize={1200}
          showHandle={false}
          className="min-h-40 shrink border-t border-border-dim"
        >
          <Timeline />
        </Resizable>
      </main>
      <Notifications />
      <RenderingWaiter />
      <HomeView />
      <Dialog.Root open={preferenceOpened} onOpenChange={(open) => changePreferenceOpenState(open)}>
        <Dialog.Content className="h-96 w-2xl overflow-hidden p-0">
          <Preference onClose={() => changePreferenceOpenState(false)} />
        </Dialog.Content>
      </Dialog.Root>
    </div>
  )
}
