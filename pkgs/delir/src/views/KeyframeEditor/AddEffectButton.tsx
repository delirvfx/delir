import type { ClipId } from '@delirvfx/core2/document'
import { Plus } from 'lucide-react'
import { Menu } from '@/components/Menu'
import { delir } from '@/domain/delir'
import { useTranslation } from '@/locales'

/** Row to choose an effect and add it into the clip */
export const AddEffectButton = ({ clipId }: { clipId: ClipId }) => {
  const t = useTranslation()
  const plugins = delir.getPlugins()

  return (
    <Menu.Root>
      <Menu.Trigger className="flex h-6 w-full items-center gap-1 rounded-none py-0 pr-1 pl-6 text-xs">
        <Plus size={12} />
        {t('keyframeEditor.contextMenu.effect')}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="z-50" align="start" sideOffset={4}>
          <Menu.Popup>
            {plugins.length === 0 && (
              <Menu.Item disabled>{t('keyframeEditor.contextMenu.pluginUnavailable')}</Menu.Item>
            )}
            {plugins.map(({ id, name }) => (
              <Menu.Item key={id} onClick={() => delir.commands.effects.add(clipId, { processor: id })}>
                {name}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
