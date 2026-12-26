import * as Delir from '@delirvfx/core'
import { useFleurContext } from '@fleur/react'
import { ContextMenu } from '@/components/ContextMenu'
import EditorStore from '@/domain/Editor/EditorStore'
import * as ProjectOps from '@/domain/Project/operations'
import { useTranslation } from '@/locales'

/** Context menu items for a layer, also shown on its clips */
export const LayerMenuItems = ({ layerId, layerIndex }: { layerId: string; layerIndex: number }) => {
  const t = useTranslation()
  const { executeOperation, getStore } = useFleurContext()

  const addLayer = () => {
    const { activeComp } = getStore(EditorStore)
    if (!activeComp) return
    executeOperation(ProjectOps.addLayer, { targetCompositionId: activeComp.id, index: layerIndex })
  }

  return (
    <>
      <ContextMenu.SubmenuRoot>
        <ContextMenu.SubmenuTrigger>{t('layer.contextMenu.createClip')}</ContextMenu.SubmenuTrigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              {(Object.keys(Delir.Engine.Renderers.RENDERERS) as Delir.Engine.Renderers.AvailableRenderer[]).map(
                (rendererId) => (
                  <ContextMenu.Item
                    key={rendererId}
                    onClick={() => executeOperation(ProjectOps.addClip, { layerId, clipRendererId: rendererId })}
                  >
                    {t(`layer.renderers.${rendererId}`)}
                  </ContextMenu.Item>
                ),
              )}
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.SubmenuRoot>
      <ContextMenu.Item onClick={addLayer}>{t('layer.contextMenu.addLayerHere')}</ContextMenu.Item>
    </>
  )
}
