import _ from 'lodash'
import { P5Hooks } from './P5Hooks'

import { UserCodeException } from '../../../Exceptions'
import Type from '../../../PluginSupport/TypeDescriptor'
import Expression from '../../../Values/Expression'
import { createExpressionContext } from '../../ExpressionSupport/createExpressionContext'
import { runInSandbox } from '../../ExpressionSupport/runInSandbox'
import type { ParamType } from '../../ParamType'
import type { ClipPreRenderContext } from '../../RenderContext/ClipPreRenderContext'
import type { ClipRenderContext } from '../../RenderContext/ClipRenderContext'
import type { IRenderer } from '../RendererBase'

interface Params {
  sketch: ParamType.Code
  opacity: ParamType.Number
}

export class P5jsRenderer implements IRenderer<Params> {
  public static get rendererId(): string {
    return 'p5js'
  }

  public static provideAssetAssignMap() {
    return {}
  }

  public static provideParameters() {
    return Type.code('sketch', {
      label: 'Sketch',
      langType: 'javascript',
      defaultValue: () => new Expression('javascript', 'function setup() {\n    \n}\n\nfunction draw() {\n    \n}\n'),
    }).number('opacity', {
      label: 'Opacity',
      animatable: true,
      defaultValue: () => 100,
    })
  }

  private sketch: { setup?: unknown; draw?: unknown }
  private exposedVariables: any
  private p5ex: P5Hooks
  private canvas: HTMLCanvasElement

  public async beforeRender(context: ClipPreRenderContext<Params>) {
    this.p5ex = new P5Hooks(context.resolver)

    this.exposedVariables = this.makeExposedVariables(context)

    const { p5 } = this.p5ex
    const scope = new Proxy({ console, p5 } as Record<PropertyKey, unknown>, {
      has: (target, key) => key in target || key in p5 || key in this.exposedVariables,
      get: (target, key) => {
        if (key in target) return target[key]
        // Expose p5 drawing methods
        if (key in p5) return typeof p5[key] === 'function' ? p5[key].bind(p5) : p5[key]
        return this.exposedVariables[key]
      },
    })

    try {
      // Functions declared by the sketch are visible only in the evaluated code, so take them out as its result.
      // p5 always has no-op `setup` and `draw`, so these names are resolvable even if the sketch doesn't declare them.
      this.sketch = runInSandbox(`${context.parameters.sketch.code}\n;({ setup, draw })`, scope)

      this.p5ex.p5.createCanvas(context.width, context.height)
      this.canvas = this.p5ex.p5.canvas
      this.canvas.width = context.width
      this.canvas.height = context.height

      if (typeof this.sketch.setup === 'function') {
        this.sketch.setup()
      }
    } catch (e) {
      throw new UserCodeException(`P5.js script error (${e.message})`, {
        sourceError: e,
        location: {
          type: 'clip',
          entityId: context.clip.id,
          paramName: 'sketch',
        },
      })
    }
  }

  public async render(context: ClipRenderContext<Params>) {
    await new Promise<void>((resolve) => {
      const intervalId = setInterval(() => {
        if (this.p5ex.preloadCount === 0) {
          resolve()
          clearInterval(intervalId)
        }
      })
    })

    this.exposedVariables = this.makeExposedVariables(context)

    try {
      if (typeof this.sketch.draw === 'function') this.sketch.draw()
    } catch (e) {
      throw new UserCodeException(`P5.js script error (${e.message})`, {
        sourceError: e,
        location: {
          type: 'clip',
          entityId: context.clip.id,
          paramName: 'sketch',
        },
      })
    }

    const ctx = context.destCanvas.getContext('2d')!
    ctx.globalAlpha = _.clamp(context.parameters.opacity, 0, 100) / 100
    ctx.drawImage(this.canvas, 0, 0)
  }

  private makeExposedVariables(context: ClipPreRenderContext<Params> | ClipRenderContext<Params>) {
    return createExpressionContext(context)
  }
}
