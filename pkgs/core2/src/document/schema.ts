type Branded<T, Name extends string> = T & { readonly __brand?: Name }

export type AssetId = Branded<string, 'Asset'>
export type CompositionId = Branded<string, 'Composition'>
export type LayerId = Branded<string, 'Layer'>
export type ClipId = Branded<string, 'Clip'>
export type EffectId = Branded<string, 'Effect'>
export type KeyframeId = Branded<string, 'Keyframe'>

export type RendererId = 'audio' | 'image' | 'video' | 'text' | 'adjustment' | 'p5js' | 'solid'

export interface RGB {
  type: 'rgb'
  /** 0 to 255 */
  r: number
  g: number
  b: number
}

export interface RGBA extends Omit<RGB, 'type'> {
  type: 'rgba'
  /** 0 to 1 */
  a: number
}

export interface AssetReference {
  type: 'asset'
  assetId: AssetId
}

export interface Script {
  type: 'expression'
  language: string
  code: string
}

/** Value of a parameter, stored as plain data that can be sent to workers */
export type ParamValue = number | boolean | string | RGB | RGBA | AssetReference | Script | null

export interface Asset {
  id: AssetId
  /** Position in the list, compared as a string */
  order: string
  name: string
  /** File extension without `.` */
  fileType: string
  /** Where the file is, such as `file:///path/to/asset.mp4`. The app decides how to load it. */
  path: string
}

export interface Composition {
  id: CompositionId
  order: string
  name: string
  width: number
  height: number
  framerate: number
  durationFrames: number
  samplingRate: number
  audioChannels: number
  backgroundColor: RGB
}

export interface Layer {
  id: LayerId
  compositionId: CompositionId
  /** Position from the front */
  order: string
  name: string
}

export interface Clip {
  id: ClipId
  layerId: LayerId
  renderer: RendererId
  placedFrame: number
  durationFrames: number
  expressions: Record<string, Script>
}

export interface Effect {
  id: EffectId
  clipId: ClipId
  order: string
  /** Name of the plugin package */
  processor: string
  /** Name that expressions refer to the effect by */
  referenceName: string | null
  expressions: Record<string, Script>
}

export type KeyframeCurve =
  /** Control points as in CSS. `x` is the time from 0 to 1, and `y` can go beyond the values. */
  | { type: 'bezier'; points: [x1: number, y1: number, x2: number, y2: number] }
  /** Keep the value until the next keyframe */
  | { type: 'hold' }
  /** Reach the next value and bounce on it */
  | { type: 'bounce' }

export const LINEAR_CURVE: KeyframeCurve = { type: 'bezier', points: [0, 0, 1, 1] }

export interface Keyframe {
  id: KeyframeId
  /** Clip or effect that has the parameter */
  ownerId: ClipId | EffectId
  paramName: string
  frameOnClip: number
  value: ParamValue
  /** How the value changes until the next keyframe */
  curve: KeyframeCurve
}

export interface EntityByTable {
  assets: Asset
  compositions: Composition
  layers: Layer
  clips: Clip
  effects: Effect
  keyframes: Keyframe
}

export type TableName = keyof EntityByTable
export type Entity = EntityByTable[TableName]

/** Entity as seen by apps. Its position is available only as the order of a list. */
export type PublicEntity<T extends TableName> = Omit<EntityByTable[T], 'order'>

export const TABLE_NAMES = ['assets', 'compositions', 'layers', 'clips', 'effects', 'keyframes'] as const

/** All entities of a project as plain data */
export type ProjectData = { [T in TableName]: EntityByTable[T][] }

export const createEmptyProjectData = (): ProjectData => ({
  assets: [],
  compositions: [],
  layers: [],
  clips: [],
  effects: [],
  keyframes: [],
})
