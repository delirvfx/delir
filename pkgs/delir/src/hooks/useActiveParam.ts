import { useSnapshot } from 'valtio'
import { editorState } from '@/domain/Editor/editorState'
import { getActiveParam } from '@/domain/Editor/operations'
import type { ParameterTarget } from '@/domain/Editor/types'
import { useSelectedClipIds } from './useSelectedClipIds'

/** Subscribe to the parameter shown in the graph or the code editor */
export const useActiveParam = (): ParameterTarget | null => {
  useSelectedClipIds()
  const { activeParam } = useSnapshot(editorState)
  return activeParam && getActiveParam()
}
