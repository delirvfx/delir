import { CLIP_TYPES, type LayerId } from '@delirvfx/core2'
import { ContextMenu } from '@/components/ContextMenu'
import { delir } from '@/domain/delir'
import { addClip } from '@/domain/Project/operations'
import t from './Layer.i18n'

/** Context menu items for a layer, also shown on its clips */
export const LayerMenuItems = ({ layerId }: { layerId: LayerId }) => {
  const addLayer = () => {
    const { compositionId } = delir.entities.get('layers', layerId)!
    delir.commands.layers.add({ compositionId, at: { before: layerId } })
  }

  return (
    <>
      <ContextMenu.SubmenuRoot>
        <ContextMenu.SubmenuTrigger>{t(t.k.contextMenu.createClip)}</ContextMenu.SubmenuTrigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              {Object.values(CLIP_TYPES).map(({ id }) => (
                <ContextMenu.Item key={id} onClick={() => addClip({ layerId, renderer: id })}>
                  {t(['renderers', id])}
                </ContextMenu.Item>
              ))}
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.SubmenuRoot>
      <ContextMenu.Separator />
      <ContextMenu.Item onClick={addLayer}>{t(t.k.contextMenu.addLayerHere)}</ContextMenu.Item>
    </>
  )
}
