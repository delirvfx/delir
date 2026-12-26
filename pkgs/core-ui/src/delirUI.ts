import type { Delir } from '@delirvfx/core2'
import { RenderingFailedException } from '@delirvfx/core2/exceptions'
import { Selection } from './Selection'
import { View } from './view/View'

/** Editing on the canvas that shows the composition */
export class DelirUI {
  public readonly selection: Selection
  public readonly view: View

  /** Fails when the environment doesn't support WebGPU */
  public static async create(delir: Delir): Promise<DelirUI> {
    const adapter = await navigator.gpu?.requestAdapter()
    if (!adapter) throw new RenderingFailedException('WebGPU is not available')
    return new DelirUI(delir, await adapter.requestDevice())
  }

  private constructor(
    delir: Delir,
    private readonly device: GPUDevice,
  ) {
    this.selection = new Selection(delir)
    this.view = new View(delir, this.selection, device)
  }

  public destroy() {
    this.view.destroy()
    this.device.destroy()
  }
}
