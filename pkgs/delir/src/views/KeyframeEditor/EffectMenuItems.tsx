import type { ClipId } from '@delirvfx/core2'
import { ContextMenu } from '@/components/ContextMenu'
import { delir } from '@/domain/delir'
import t from './KeyframeEditor.i18n'

/** Submenu to add an effect into the clip */
export const EffectMenuItems = ({ clipId }: { clipId: ClipId }) => {
  const plugins = delir.getPlugins()

  return (
    <ContextMenu.SubmenuRoot>
      <ContextMenu.SubmenuTrigger>{t(t.k.contextMenu.effect)}</ContextMenu.SubmenuTrigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            {plugins.length === 0 && (
              <ContextMenu.Item disabled>{t(t.k.contextMenu.pluginUnavailable)}</ContextMenu.Item>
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
