import Mousetrap from 'mousetrap'
import { useEffect } from 'react'
import { makeMousetrapIgnoreInputHandler } from '@/utils/makeMousetrapHandler'
import {
  uiActionCopy,
  uiActionCut,
  uiActionPaste,
  uiActionRedo,
  uiActionSeekBy,
  uiActionTogglePreview,
  uiActionUndo,
} from '@/utils/UIActions'

export const ShortcutHandler = () => {
  useEffect(() => {
    const trap = new Mousetrap(window as unknown as Element)

    trap.bind(
      'space',
      makeMousetrapIgnoreInputHandler((e) => {
        e.preventDefault()
        e.stopPropagation()
        uiActionTogglePreview()
      }),
    )
    trap.bind(
      ['left', 'right'],
      makeMousetrapIgnoreInputHandler((e, combo) => {
        // Menus and sliders move their focus or value with the same keys
        if (e.defaultPrevented) return
        e.preventDefault()
        uiActionSeekBy(combo === 'left' ? -1 : 1)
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
        uiActionUndo()
      }),
    )
    trap.bind(
      'mod+shift+z',
      makeMousetrapIgnoreInputHandler((e) => {
        e.preventDefault()
        uiActionRedo()
      }),
    )

    return () => {
      trap.reset()
    }
  }, [])

  return null
}
