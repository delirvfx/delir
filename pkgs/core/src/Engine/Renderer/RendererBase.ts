import type { TypeDescriptor } from '../../PluginSupport/TypeDescriptor'
import type { ClipPreRenderContext } from '../RenderContext/ClipPreRenderContext'
import type { ClipRenderContext } from '../RenderContext/ClipRenderContext'

export interface IRendererStatic {
  rendererId: string

  new (): IRenderer<any>
  provideAssetAssignMap(): { [extName: string]: string }
  provideParameters(): TypeDescriptor
}

export interface IRenderer<T extends { [paramName: string]: any }> {
  beforeRender(request: ClipPreRenderContext<T>): Promise<void>
  render(request: ClipRenderContext<T>): Promise<void>
}
