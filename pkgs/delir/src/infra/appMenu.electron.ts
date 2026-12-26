import type { AppMenuController } from './appMenu'

export const electronAppMenu: AppMenuController = {
  register: (menu) => {
    native.menu.setApplicationMenu(menu)
    // The menu stays until it is replaced
    return () => {}
  },
}
