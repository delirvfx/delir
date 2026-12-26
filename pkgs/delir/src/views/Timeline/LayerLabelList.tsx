import type * as Delir from '@delirvfx/core'
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/react'
import { isSortable } from '@dnd-kit/react/sortable'
import type { ReactNode } from 'react'
import { useEventCallback } from '@/utils/hooks'
import { LayerLabel } from './LayerLabel'

export const LayerLabelList = ({
  layers,
  openableLayerId,
  opened,
  renderBelowLayer,
  onToggle,
  onLayerSort,
  onLayerSelect,
  onLayerRemove,
}: {
  layers: readonly Delir.Entity.Layer[]
  /** Layer that has parameters to show */
  openableLayerId: string | null
  opened: boolean
  renderBelowLayer: (layer: Delir.Entity.Layer) => ReactNode
  onToggle: () => void
  onLayerSort: (layerId: string, newIndex: number) => void
  onLayerSelect: (layerId: string) => void
  onLayerRemove: (layerId: string) => void
}) => {
  const handleDragEnd = useEventCallback(({ canceled, operation: { source } }: DragEndEvent) => {
    if (canceled || !isSortable(source) || source.initialIndex === source.index) return
    onLayerSort(String(source.id), source.index)
  })

  return (
    <DragDropProvider onDragEnd={handleDragEnd}>
      <ul>
        {layers.map((layer, idx) => (
          <LayerLabel
            key={layer.id}
            layer={layer}
            layerIndex={idx}
            opened={layer.id === openableLayerId ? opened : null}
            onToggle={onToggle}
            onSelect={onLayerSelect}
            onRemove={onLayerRemove}
          >
            {renderBelowLayer(layer)}
          </LayerLabel>
        ))}
      </ul>
    </DragDropProvider>
  )
}
