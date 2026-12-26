import type { LayerId } from '@delirvfx/core2/document'
import { delir } from '@/domain/delir'
import { useChildIds } from './useChildIds'

/** Whether the layer has clips that show a waveform or frames. The type of a clip never changes. */
export const useHasMediaClip = (layerId: LayerId): boolean =>
  useChildIds('clips', layerId).some((id) => {
    const renderer = delir.entities.get('clips', id)?.renderer
    return renderer === 'audio' || renderer === 'video'
  })
