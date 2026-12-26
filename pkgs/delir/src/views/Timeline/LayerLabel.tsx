import type { LayerId } from '@delirvfx/core2/document'
import { useSortable } from '@dnd-kit/react/sortable'
import { ChevronDown, ChevronRight, GripVertical } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useSnapshot } from 'valtio'
import { ContextMenu } from '@/components/ContextMenu'
import { FakeInput } from '@/components/FakeInput'
import { delir } from '@/domain/delir'
import { editorState } from '@/domain/Editor/editorState'
import { changeActiveLayer } from '@/domain/Editor/operations'
import { useEntity } from '@/hooks/useEntity'
import { useHasMediaClip } from '@/hooks/useHasMediaClip'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'

export const LayerLabel = ({
  layerId,
  layerIndex,
  opened,
  children,
  onToggle,
}: {
  layerId: LayerId
  layerIndex: number
  /** null when the layer has no parameters to show */
  opened: boolean | null
  /** Shown below the label, and moved with it */
  children: ReactNode
  onToggle: () => void
}) => {
  const t = useTranslation()
  const layer = useEntity('layers', layerId)
  const hasMediaClip = useHasMediaClip(layerId)
  const { activeLayerId } = useSnapshot(editorState)
  const { ref, handleRef } = useSortable({ id: layerId, index: layerIndex })
  const [isRenaming, setIsRenaming] = useState(false)

  const handleChangeName = useEventCallback((name: string | undefined) => {
    delir.commands.layers.update(layerId, { name: name ?? '' })
  })

  if (!layer) return null

  const addLayer = () => {
    delir.commands.layers.add({ compositionId: layer.compositionId, at: { before: layerId } })
  }

  return (
    <li ref={ref}>
      <ContextMenu.Root>
        <ContextMenu.Trigger
          className={twm(
            // The same height as `Layer`, including the border
            'flex w-full items-center gap-1 border-b border-foreground/10 px-1',
            hasMediaClip ? 'h-[49px]' : 'h-[25px]',
            layerId === activeLayerId && 'bg-foreground/10',
          )}
          onClick={() => changeActiveLayer(layerId)}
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
              <ContextMenu.Item onClick={() => delir.commands.layers.remove(layerId)}>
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
