import type { ClipSnapshot, LayerId } from '@delirvfx/core2/document'
import { proxy } from 'valtio'
import type { DragEntity, NotificationEntry, ParameterTarget } from './types'

interface EditorState {
  projectPath: string | null
  activeLayerId: LayerId | null
  /** Parameter shown in the graph or the code editor. Read it with `getActiveParam`. */
  activeParam: ParameterTarget | null
  dragEntity: DragEntity | null
  /** Kept as is by `ref`, because entities must stay plain data to be written into the document */
  clipboard: ClipSnapshot | null
  preferenceOpened: boolean
  homeOpened: boolean
  notifications: NotificationEntry[]
}

/** State of the app that isn't in the document. Keep only IDs of entities here. */
export const editorState = proxy<EditorState>({
  projectPath: null,
  activeLayerId: null,
  activeParam: null,
  dragEntity: null,
  clipboard: null,
  preferenceOpened: false,
  homeOpened: true,
  notifications: [],
})
