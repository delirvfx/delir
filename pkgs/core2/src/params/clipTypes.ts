import type { RendererId } from '../document/schema'
import { ColorRGB, ColorRGBA, Expression } from '../values'
import Type, { type TypeDescriptor } from './TypeDescriptor'

export interface ClipType {
  id: RendererId
  parameters: TypeDescriptor
  /** Parameter that receives an asset of each file type */
  assetParams: Record<string, string>
}

export const GENERIC_FAMILIES = ['sans-serif', 'serif', 'cursive', 'fantasy', 'monospace']

const placeable = (parameters: TypeDescriptor) =>
  parameters
    .number('x', { label: 'Position X', animatable: true })
    .number('y', { label: 'Position Y', animatable: true })

const opacity = (parameters: TypeDescriptor) =>
  parameters.float('opacity', { label: 'Opacity', animatable: true, defaultValue: () => 100 })

const createTransform = (parameters: TypeDescriptor) =>
  opacity(
    placeable(parameters)
      .float('scale', { label: 'Scale', animatable: true, defaultValue: () => 100 })
      .float('rotate', { label: 'Rotation', animatable: true, defaultValue: () => 0 }),
  )

const DEFAULT_SKETCH = 'function setup() {\n    \n}\n\nfunction draw() {\n    \n}\n'

export const CLIP_TYPES: Record<RendererId, ClipType> = {
  solid: {
    id: 'solid',
    assetParams: {},
    parameters: opacity(
      placeable(
        Type.colorRgb('color', { label: 'Color', animatable: true, defaultValue: () => new ColorRGB(0, 0, 0) }),
      ).float('scale', { label: 'Scale', animatable: true, defaultValue: () => 100 }),
    ),
  },
  video: {
    id: 'video',
    assetParams: { mp4: 'source' },
    parameters: createTransform(
      Type.asset('source', { label: 'Movie file', extensions: ['mp4'] })
        .number('offsetTime', { label: 'Start time', animatable: false, defaultValue: () => 0 })
        .float('playbackRate', { label: 'Play speed (%)', defaultValue: () => 100, animatable: false })
        .bool('loop', { label: 'Loop', animatable: false }),
    ),
  },
  audio: {
    id: 'audio',
    assetParams: { wav: 'source', webm: 'source', mpeg: 'source', mp3: 'source', ogg: 'source' },
    parameters: Type.asset('source', { label: 'Audio file', extensions: ['wav', 'webm', 'mpeg', 'mp3', 'ogg'] })
      .float('volume', { label: 'Volume', defaultValue: () => 100, animatable: true })
      .float('startTime', { label: 'Start time(sec)', animatable: false, defaultValue: () => 0 }),
  },
  image: {
    id: 'image',
    assetParams: { jpeg: 'source', jpg: 'source', png: 'source', gif: 'source', svg: 'source' },
    parameters: createTransform(
      Type.asset('source', { label: 'Image', extensions: ['jpeg', 'jpg', 'png', 'gif', 'svg'] }),
    ),
  },
  text: {
    id: 'text',
    assetParams: {},
    parameters: opacity(
      placeable(
        Type.string('text', { label: 'Text' })
          .enum('family', { label: 'Font family', selection: GENERIC_FAMILIES })
          .enum('weight', {
            label: 'weight',
            defaultValue: () => '400',
            selection: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
          })
          .number('size', { label: 'Font size', defaultValue: () => 14 })
          .number('lineHeight', { label: 'Line height (%)', defaultValue: () => 100 })
          .enum('align', {
            label: 'Align',
            selection: ['left', 'center', 'right'],
            defaultValue: () => 'left',
          })
          .colorRgba('color', { label: 'Color', defaultValue: () => new ColorRGBA(0, 0, 0, 1) }),
      ).float('rotate', { label: 'Rotation', defaultValue: () => 0, animatable: true }),
    ),
  },
  adjustment: {
    id: 'adjustment',
    assetParams: {},
    parameters: Type.number('opacity', { label: 'Opacity', defaultValue: () => 100, animatable: true }),
  },
  p5js: {
    id: 'p5js',
    assetParams: {},
    parameters: Type.code('sketch', {
      label: 'Sketch',
      langType: 'javascript',
      defaultValue: () => new Expression('javascript', DEFAULT_SKETCH),
    }).number('opacity', { label: 'Opacity', animatable: true, defaultValue: () => 100 }),
  },
}

/** Find the clip type that plays the file type, and its parameter for the asset */
export const findClipTypeForFile = (fileType: string): { renderer: RendererId; paramName: string } | null => {
  for (const { id, assetParams } of Object.values(CLIP_TYPES)) {
    if (Object.hasOwn(assetParams, fileType)) return { renderer: id, paramName: assetParams[fileType] }
  }
  return null
}
