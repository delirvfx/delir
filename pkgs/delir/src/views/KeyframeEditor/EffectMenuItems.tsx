import { useFleurContext, useStore } from '@fleur/react'
import { ContextMenu } from '@/components/ContextMenu'
import * as ProjectOps from '@/domain/Project/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useTranslation } from '@/locales'

/** Submenu to add an effect into the clip */
export const EffectMenuItems = ({ clipId }: { clipId: string }) => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const plugins = useStore((getStore) => getStore(RendererStore).getPostEffectPlugins())

  return (
    <ContextMenu.SubmenuRoot>
      <ContextMenu.SubmenuTrigger>{t('keyframeEditor.contextMenu.effect')}</ContextMenu.SubmenuTrigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            {plugins.length === 0 && (
              <ContextMenu.Item disabled>{t('keyframeEditor.contextMenu.pluginUnavailable')}</ContextMenu.Item>
            )}
            {plugins.map(({ id, name }) => (
              <ContextMenu.Item
                key={id}
                onClick={() => executeOperation(ProjectOps.addEffectIntoClip, { clipId, processorId: id })}
              >
                {name}
              </ContextMenu.Item>
            ))}
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.SubmenuRoot>
  )
}
