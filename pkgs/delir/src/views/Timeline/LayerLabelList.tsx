import type { CompositionId } from '@delirvfx/core2'
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/react'
import { isSortable } from '@dnd-kit/react/sortable'
import { delir } from '@/domain/delir'
import { useChildIds } from '@/hooks/useChildIds'
import { useEventCallback } from '@/utils/hooks'
import { LayerLabel } from './LayerLabel'

export const LayerLabelList = ({ compositionId }: { compositionId: CompositionId }) => {
  const layerIds = useChildIds('layers', compositionId)

  const handleDragEnd = useEventCallback(({ canceled, operation: { source } }: DragEndEvent) => {
    if (canceled || !isSortable(source) || source.initialIndex === source.index) return

    const { initialIndex, index } = source
    const targetId = layerIds[index]
    delir.commands.layers.move(String(source.id), index < initialIndex ? { before: targetId } : { after: targetId })
  })

  return (
    <DragDropProvider onDragEnd={handleDragEnd}>
      <ul>
        {layerIds.map((layerId, index) => (
          <LayerLabel key={layerId} layerId={layerId} layerIndex={index} />
        ))}
      </ul>
    </DragDropProvider>
  )
}
