import type { Delir } from '@delirvfx/core2'
import { Selection } from './Selection'

/** Editing on the canvas that shows the composition */
export class DelirUI {
  public readonly selection: Selection

  public static async create(delir: Delir): Promise<DelirUI> {
    return new DelirUI(delir)
  }

  private constructor(delir: Delir) {
    this.selection = new Selection(delir)
  }
}
