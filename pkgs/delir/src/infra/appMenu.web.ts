import { Platform } from '@/utils/platform'
import type { AppMenuController, AppMenuItem } from './appMenu'

/** Keys of text editing, which browsers handle by themselves in inputs */
const TEXT_EDITING_KEYS = ['a', 'c', 'v', 'x', 'y', 'z']

const isTextInput = (target: EventTarget | null) =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLElement && target.isContentEditable)

const matchAccelerator = (e: KeyboardEvent, accelerator: string) => {
  const keys = accelerator.toLowerCase().split('+')
  return (
    e.key.toLowerCase() === keys.at(-1) &&
    (Platform.isMacOS ? e.metaKey : e.ctrlKey) === keys.includes('cmdorctrl') &&
    e.shiftKey === keys.includes('shift') &&
    e.altKey === keys.includes('alt')
  )
}

const flattenItems = (menu: AppMenuItem[]): AppMenuItem[] =>
  menu.flatMap((item) => [item, ...flattenItems(item.submenu ?? [])])

export const webAppMenu: AppMenuController = {
  register: (menu) => {
    // Items with a role are standard actions of browsers
    const items = flattenItems(menu).filter(({ accelerator, role }) => accelerator && !role)

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTextInput(e.target) && TEXT_EDITING_KEYS.includes(e.key.toLowerCase())) return

      const item = items.find(({ accelerator }) => matchAccelerator(e, accelerator!))
      if (!item) return
      e.preventDefault()
      if (item.enabled !== false) item.click?.()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  },
}
