import type { DelirDocument } from '../DelirDocument'
import { createAssetCommands } from './assets'
import { createClipCommands } from './clips'
import { createCompositionCommands } from './compositions'
import { createEffectCommands } from './effects'
import { createExpressionCommands } from './expressions'
import { createKeyframeCommands } from './keyframes'
import { createLayerCommands } from './layers'

/** All operations that change the document */
export const createCommands = (document: DelirDocument) => ({
  assets: createAssetCommands(document),
  compositions: createCompositionCommands(document),
  layers: createLayerCommands(document),
  clips: createClipCommands(document),
  effects: createEffectCommands(document),
  keyframes: createKeyframeCommands(document),
  expressions: createExpressionCommands(document),
})

export type Commands = ReturnType<typeof createCommands>
