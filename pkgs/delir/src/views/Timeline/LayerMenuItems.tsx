import type { LayerId } from '@delirvfx/core2/document'
import { CLIP_TYPES } from '@delirvfx/core2/params'
import { ContextMenu } from '@/components/ContextMenu'
import { delir } from '@/domain/delir'
import { addClip } from '@/domain/Project/operations'
import { useTranslation } from '@/locales'

/** Context menu items for a layer, also shown on its clips */
export const LayerMenuItems = ({ layerId }: { layerId: LayerId }) => {
  const t = useTranslation()
  const addLayer = () => {
    const { compositionId } = delir.entities.get('layers', layerId)!
    delir.commands.layers.add({ compositionId, at: { before: layerId } })
  }

  return (
    <>
      <ContextMenu.SubmenuRoot>
        <ContextMenu.SubmenuTrigger>{t('layer.contextMenu.createClip')}</ContextMenu.SubmenuTrigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              {Object.values(CLIP_TYPES).map(({ id }) => (
                <ContextMenu.Item key={id} onClick={() => addClip({ layerId, renderer: id })}>
                  {t(`layer.renderers.${id}`)}
                </ContextMenu.Item>
              ))}
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.SubmenuRoot>
      <ContextMenu.Item onClick={addLayer}>{t('layer.contextMenu.addLayerHere')}</ContextMenu.Item>
    </>
  )
}
