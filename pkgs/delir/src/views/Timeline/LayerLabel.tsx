import type * as Delir from '@delirvfx/core'
import { useSortable } from '@dnd-kit/react/sortable'
import { useFleurContext, useStore } from '@fleur/react'
import { ChevronDown, ChevronRight, GripVertical } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import { FakeInput } from '@/components/FakeInput'
import { getActiveComp, getActiveLayerId } from '@/domain/Editor/selectors'
import * as ProjectOps from '@/domain/Project/operations'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'

export const LayerLabel = ({
  layer,
  layerIndex,
  opened,
  children,
  onToggle,
  onSelect,
  onRemove,
}: {
  layer: Delir.Entity.Layer
  layerIndex: number
  /** null when the layer has no parameters to show */
  opened: boolean | null
  /** Shown below the label, and moved with it */
  children: ReactNode
  onToggle: () => void
  onSelect: (layerId: string) => void
  onRemove: (layerId: string) => void
}) => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const { activeComp, activeLayerId } = useStore((getStore) => ({
    activeComp: getActiveComp(getStore),
    activeLayerId: getActiveLayerId(getStore),
  }))
  const { ref, handleRef } = useSortable({ id: layer.id, index: layerIndex })
  const [isRenaming, setIsRenaming] = useState(false)

  const handleChangeName = useEventCallback((name: string | undefined) => {
    executeOperation(ProjectOps.modifyLayer, { layerId: layer.id, patch: { name: name ?? '' } })
  })

  const addLayer = () => {
    if (!activeComp) return
    executeOperation(ProjectOps.addLayer, { targetCompositionId: activeComp.id, index: layerIndex })
  }

  return (
    <li ref={ref}>
      <ContextMenu.Root>
        <ContextMenu.Trigger
          className={twm(
            'flex h-[25px] w-full items-center gap-1 border-b border-foreground/10 px-1',
            layer.id === activeLayerId && 'bg-foreground/10',
          )}
          onClick={() => onSelect(layer.id)}
        >
          <span ref={handleRef} className="flex-none cursor-grab opacity-40">
            <GripVertical size={12} />
          </span>
          {opened != null && (
            <button type="button" className="flex-none" aria-expanded={opened} onClick={onToggle}>
              {opened ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </button>
          )}
          <FakeInput
            $size="sm"
            className="min-w-0 flex-1"
            value={layer.name}
            placeholder={`Layer ${layerIndex + 1}`}
            editing={isRenaming}
            onEditingChange={setIsRenaming}
            onChange={handleChangeName}
          />
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            {/* Focus must stay on the name input that the rename item opens */}
            <ContextMenu.Popup finalFocus={false}>
              <ContextMenu.Item onClick={() => setIsRenaming(true)}>
                {t('layerLabel.contextMenu.renameLayer')}
              </ContextMenu.Item>
              <ContextMenu.Item onClick={() => onRemove(layer.id)}>
                {t('layerLabel.contextMenu.removeLayer')}
              </ContextMenu.Item>
              <ContextMenu.Item onClick={addLayer}>{t('layerLabel.contextMenu.addLayerHere')}</ContextMenu.Item>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
      {children}
    </li>
  )
}
