import { useFleurContext, useStore } from '@fleur/react'
import { Plus } from 'lucide-react'
import { Menu } from '@/components/Menu'
import * as ProjectOps from '@/domain/Project/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useTranslation } from '@/locales'

/** Row to choose an effect and add it into the clip */
export const AddEffectButton = ({ clipId }: { clipId: string }) => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const plugins = useStore((getStore) => getStore(RendererStore).getPostEffectPlugins())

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
              <Menu.Item
                key={id}
                onClick={() => executeOperation(ProjectOps.addEffectIntoClip, { clipId, processorId: id })}
              >
                {name}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
