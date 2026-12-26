import * as Delir from '@delirvfx/core'
import { useFleurContext } from '@fleur/react'
import { ContextMenu } from '@/components/ContextMenu'
import EditorStore from '@/domain/Editor/EditorStore'
import * as ProjectOps from '@/domain/Project/operations'
import t from './Layer.i18n'

/** Context menu items for a layer, also shown on its clips */
export const LayerMenuItems = ({ layerId, layerIndex }: { layerId: string; layerIndex: number }) => {
  const { executeOperation, getStore } = useFleurContext()

  const addLayer = () => {
    const { activeComp } = getStore(EditorStore)
    if (!activeComp) return
    executeOperation(ProjectOps.addLayer, { targetCompositionId: activeComp.id, index: layerIndex })
  }

  return (
    <>
      <ContextMenu.SubmenuRoot>
        <ContextMenu.SubmenuTrigger>{t(t.k.contextMenu.createClip)}</ContextMenu.SubmenuTrigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              {Object.values(Delir.Engine.Renderers.RENDERERS).map(({ rendererId }) => (
                <ContextMenu.Item
                  key={rendererId}
                  onClick={() => executeOperation(ProjectOps.addClip, { layerId, clipRendererId: rendererId })}
                >
                  {t(['renderers', rendererId])}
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
