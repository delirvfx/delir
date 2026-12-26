import { useEntity } from './useEntity'
import { usePreviewState } from './usePreviewState'

/** Subscribe to the opened composition */
export const useActiveComposition = () => useEntity('compositions', usePreviewState().compositionId)
