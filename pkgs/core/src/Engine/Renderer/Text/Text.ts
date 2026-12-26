import _ from 'lodash'

import Type from '../../../PluginSupport/TypeDescriptor'
import type { TypeDescriptor } from '../../../PluginSupport/TypeDescriptor'
import ColorRGBA from '../../../Values/ColorRGBA'
import type { ParamType } from '../../ParamType'
import type { ClipPreRenderContext } from '../../RenderContext/ClipPreRenderContext'
import type { ClipRenderContext } from '../../RenderContext/ClipRenderContext'
import type { IRenderer } from '../RendererBase'

interface TextRendererParam {
  text: ParamType.String
  family: ParamType.Enum
  weight: ParamType.Enum
  size: ParamType.Number
  lineHeight: ParamType.Number
  align: ParamType.Enum
  color: ParamType.ColorRGBA
  x: ParamType.Number
  y: ParamType.Number
  rotate: ParamType.Float
  opacity: ParamType.Float
}

const GENERIC_FAMILIES = ['sans-serif', 'serif', 'cursive', 'fantasy', 'monospace']

export class TextRenderer implements IRenderer<TextRendererParam> {
  public static get rendererId(): string {
    return 'text'
  }

  public static provideParameters(): TypeDescriptor {
    return Type.string('text', {
      label: 'Text',
    })
      .enum('family', {
        label: 'Font family',
        selection: GENERIC_FAMILIES,
      })
      .enum('weight', {
        label: 'weight',
        defaultValue: () => '400',
        selection: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
      })
      .number('size', {
        label: 'Font size',
        defaultValue: () => 14,
      })
      .number('lineHeight', {
        label: 'Line height (%)',
        defaultValue: () => 100,
      })
      .enum('align', {
        label: 'Align',
        selection: ['left', 'center', 'right'],
        defaultValue: () => 'left',
      })
      .colorRgba('color', {
        label: 'Color',
        defaultValue: () => new ColorRGBA(0, 0, 0, 1),
      })
      .number('x', {
        label: 'Position X',
        defaultValue: () => 0,
        animatable: true,
      })
      .number('y', {
        label: 'Position Y',
        defaultValue: () => 0,
        animatable: true,
      })
      .float('rotate', {
        label: 'Rotation',
        defaultValue: () => 0,
        animatable: true,
      })
      .float('opacity', {
        label: 'Opacity',
        animatable: true,
        defaultValue: () => 100,
      })
  }

  public static provideAssetAssignMap() {
    return {}
  }

  private bufferCanvas: HTMLCanvasElement

  public async beforeRender(context: ClipPreRenderContext<TextRendererParam>) {
    this.bufferCanvas = document.createElement('canvas')
  }

  public async render(context: ClipRenderContext<TextRendererParam>) {
    const param = context.parameters
    const ctx = context.destCanvas.getContext('2d')!
    const family = GENERIC_FAMILIES.includes(param.family) ? param.family : `"${param.family}"`
    const lineHeight = param.size * (param.lineHeight / 100)
    const rad = (param.rotate * Math.PI) / 180

    ctx.font = `${param.weight} ${param.size}px/${lineHeight} ${family}`

    const lines = param.text.split('\n')
    const height = lines.length * lineHeight
    const width = lines.reduce((mostLongWidth, line) => Math.max(mostLongWidth, ctx.measureText(line).width), 0)
    const alignOffsetX = param.align === 'center' ? -width / 2 : param.align === 'right' ? -width : 0

    ctx.translate(param.x + alignOffsetX, param.y)
    ctx.translate(width / 2, height / 2)
    ctx.rotate(rad)
    ctx.translate(-width / 2, -height / 2)

    ctx.globalAlpha = _.clamp(param.opacity, 0, 100) / 100
    ctx.textBaseline = 'top'
    ctx.fillStyle = param.color.toString()

    let placePointY = 0

    for (const line of lines) {
      ctx.fillText(line, 0, placePointY)
      placePointY += lineHeight
    }
  }
}
