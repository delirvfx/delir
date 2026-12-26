import type { AppMenuItem } from '../../electron/NativeApi'
import { electronAppMenu } from './appMenu.electron'
import { webAppMenu } from './appMenu.web'
import { isElectron } from './runtime'

export type { AppMenuItem }

export interface AppMenuController {
  /** Make the shortcuts of the menu work. Returns a function to stop it. */
  register: (menu: AppMenuItem[]) => () => void
}

export const appMenu: AppMenuController = isElectron ? electronAppMenu : webAppMenu
