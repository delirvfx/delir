import { useFleurContext, useStore } from '@fleur/react'
import { useEffect, useState } from 'react'
import { Dialog } from '@/components/Dialog'
import { LiquidGlassFilter } from '@/components/LiquidGlassFilter'
import { Resizable } from '@/components/Resizable'
import EditorStore from '@/domain/Editor/EditorStore'
import * as EditorOps from '@/domain/Editor/operations'
import { useEventCallback } from '@/utils/hooks'
import { AssetsView } from '../AssetsView/AssetsView'
import { NavigationView } from '../NavigationView/NavigationView'
import { Notifications } from '../Notifications/Notifications'
import { Preference } from '../Preference/Preference'
import { PreviewView } from '../PreviewView/PreviewView'
import { RenderingWaiter } from '../RenderingWaiter/RenderingWaiter'
import { Timeline } from '../Timeline/Timeline'
import { ShortcutHandler } from './ShortcutHandler'

const AUTO_SAVE_INTERVAL_MS = 3 * 60 * 1000

export const AppView = () => {
  const { executeOperation } = useFleurContext()
  const { preferenceOpened } = useStore((getStore) => ({
    preferenceOpened: getStore(EditorStore).getState().preferenceOpened,
  }))
  const [initialTimelineHeight] = useState(() => Math.round(window.innerHeight / 2))

  useEffect(() => {
    const timer = setInterval(() => executeOperation(EditorOps.autoSaveProject), AUTO_SAVE_INTERVAL_MS)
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

  const handlePreferenceOpenChange = useEventCallback((open: boolean) => {
    executeOperation(EditorOps.changePreferenceOpenState, { open })
  })

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <LiquidGlassFilter />
      <ShortcutHandler />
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
      <Dialog.Root open={preferenceOpened} onOpenChange={handlePreferenceOpenChange}>
        <Dialog.Content className="h-dvh max-h-none w-dvw max-w-none rounded-none border-0 p-0">
          <Preference onClose={() => handlePreferenceOpenChange(false)} />
        </Dialog.Content>
      </Dialog.Root>
    </div>
  )
}
