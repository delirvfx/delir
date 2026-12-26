import type { CompositionId, LayerId } from '@delirvfx/core2/document'
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/react'
import { isSortable } from '@dnd-kit/react/sortable'
import type { ReactNode } from 'react'
import { delir } from '@/domain/delir'
import { getPositionAt } from '@/domain/Project/operations'
import { useChildIds } from '@/hooks/useChildIds'
import { useEventCallback } from '@/utils/hooks'
import { LayerLabel } from './LayerLabel'

export const LayerLabelList = ({
  compositionId,
  openableLayerId,
  opened,
  renderBelowLayer,
  onToggle,
}: {
  compositionId: CompositionId
  /** Layer that has parameters to show */
  openableLayerId: LayerId | null
  opened: boolean
  renderBelowLayer: (layerId: LayerId) => ReactNode
  onToggle: () => void
}) => {
  const layerIds = useChildIds('layers', compositionId)

  const handleDragEnd = useEventCallback(({ canceled, operation: { source } }: DragEndEvent) => {
    if (canceled || !isSortable(source) || source.initialIndex === source.index) return
    const layerId = String(source.id)
    delir.commands.layers.move(layerId, getPositionAt(layerIds, layerId, source.index))
  })

  return (
    <DragDropProvider onDragEnd={handleDragEnd}>
      <ul>
        {layerIds.map((layerId, idx) => (
          <LayerLabel
            key={layerId}
            layerId={layerId}
            layerIndex={idx}
            opened={layerId === openableLayerId ? opened : null}
            onToggle={onToggle}
          >
            {renderBelowLayer(layerId)}
          </LayerLabel>
        ))}
      </ul>
    </DragDropProvider>
  )
}
