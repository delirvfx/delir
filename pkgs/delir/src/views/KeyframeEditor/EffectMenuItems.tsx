import type { ClipId } from '@delirvfx/core2/document'
import { ContextMenu } from '@/components/ContextMenu'
import { delir } from '@/domain/delir'
import { useTranslation } from '@/locales'

/** Submenu to add an effect into the clip */
export const EffectMenuItems = ({ clipId }: { clipId: ClipId }) => {
  const t = useTranslation()
  const plugins = delir.getPlugins()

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
              <ContextMenu.Item key={id} onClick={() => delir.commands.effects.add(clipId, { processor: id })}>
                {name}
              </ContextMenu.Item>
            ))}
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.SubmenuRoot>
  )
}
