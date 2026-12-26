import { useFleurContext } from '@fleur/react'
import Mousetrap from 'mousetrap'
import { useEffect } from 'react'
import EditorStore from '@/domain/Editor/EditorStore'
import * as RendererOps from '@/domain/Renderer/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { makeMousetrapIgnoreInputHandler } from '@/utils/makeMousetrapHandler'
import { uiActionCopy, uiActionCut, uiActionPaste, uiActionRedo, uiActionUndo } from '@/utils/UIActions'

export const ShortcutHandler = () => {
  const { executeOperation, getStore } = useFleurContext()

  useEffect(() => {
    const trap = new Mousetrap(window as unknown as Element)

    trap.bind(
      'space',
      makeMousetrapIgnoreInputHandler((e) => {
        e.preventDefault()
        e.stopPropagation()

        const activeComp = getStore(EditorStore).getActiveComposition()
        if (!activeComp) return

        if (getStore(RendererStore).previewPlaying) {
          executeOperation(RendererOps.stopPreview)
        } else {
          executeOperation(RendererOps.startPreview, { compositionId: activeComp.id })
        }
      }),
    )
    trap.bind('mod+c', (e) => {
      e.preventDefault()
      uiActionCopy()
    })
    trap.bind('mod+x', (e) => {
      e.preventDefault()
      uiActionCut()
    })
    trap.bind('mod+v', (e) => {
      e.preventDefault()
      uiActionPaste()
    })
    trap.bind(
      'mod+z',
      makeMousetrapIgnoreInputHandler((e) => {
        e.preventDefault()
        uiActionUndo(executeOperation)
      }),
    )
    trap.bind(
      'mod+shift+z',
      makeMousetrapIgnoreInputHandler((e) => {
        e.preventDefault()
        uiActionRedo(executeOperation)
      }),
    )

    return () => {
      trap.reset()
    }
  }, [])

  return null
}
