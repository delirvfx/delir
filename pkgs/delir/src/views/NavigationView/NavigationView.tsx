import { useFleurContext, useStore } from '@fleur/react'
import { Clapperboard, Pause, Play } from 'lucide-react'
import { parse } from 'pathe'
import { type MouseEvent, useEffect } from 'react'
import { IconButton } from '@/components/IconButton'
import { useModalMounter } from '@/components/ModalOwner'
import { Tooltip } from '@/components/Tooltip'
import EditorStore from '@/domain/Editor/EditorStore'
import * as RendererOps from '@/domain/Renderer/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useTranslation } from '@/locales'
import { type RenderingOption, RenderingSettingModal } from '@/modals/RenderingSettingModal/RenderingSettingModal'
import { useEventCallback } from '@/utils/hooks'
import { AppMenu } from '../AppMenu/AppMenu'

export const NavigationView = () => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const { mountModal } = useModalMounter()

  const { previewPlaying, activeComp, project, projectPath } = useStore((getStore) => {
    const { activeComp, project, projectPath } = getStore(EditorStore).getState()

    return {
      activeComp,
      project,
      projectPath,
      previewPlaying: getStore(RendererStore).previewPlaying,
    }
  })

  const projectName = project && (projectPath ? parse(projectPath).name : 'New Project')

  useEffect(() => {
    document.title = projectName ? `${projectName} - Delir` : 'Delir'
  }, [projectName])

  const handleClickPreview = useEventCallback(() => {
    if (previewPlaying) {
      executeOperation(RendererOps.stopPreview)
      return
    }

    if (!activeComp) return
    executeOperation(RendererOps.startPreview, { compositionId: activeComp.id })
  })

  const handleClickRendering = useEventCallback(async () => {
    if (!activeComp) return

    const result = await mountModal<RenderingOption | false>((resolve) => <RenderingSettingModal onClose={resolve} />)
    if (!result) return

    executeOperation(RendererOps.renderDestinate, {
      compositionId: activeComp.id,
      destPath: result.destination,
      encodingOption: result.encodingOption,
    })
  })

  const handleDoubleClick = useEventCallback((e: MouseEvent<HTMLElement>) => {
    if (e.target === e.currentTarget) native.window.toggleMaximize()
  })

  return (
    <header
      // The paddings keep the window buttons drawn by the OS uncovered
      className="flex min-h-10.5 flex-none items-center border-b border-border-dim bg-background-dark pr-3 pl-1.25 app-drag platform-mac:pl-22 platform-win:pr-36 platform-linux:pr-36"
      onDoubleClick={handleDoubleClick}
    >
      <AppMenu />
      <div className="ml-auto flex min-w-0 items-center gap-1 app-no-drag">
        <span className="max-w-48 truncate px-2 text-xs text-muted-foreground">{projectName}</span>
        <Tooltip side="bottom" content={t('navigationView.preview')}>
          <IconButton $variant="ghost" $size="sm" aria-label={t('navigationView.preview')} onClick={handleClickPreview}>
            {previewPlaying ? <Pause size={16} /> : <Play size={16} />}
          </IconButton>
        </Tooltip>
        <Tooltip side="bottom" content={t('navigationView.rendering')}>
          <IconButton
            $variant="ghost"
            $size="sm"
            aria-label={t('navigationView.rendering')}
            onClick={handleClickRendering}
          >
            <Clapperboard size={16} />
          </IconButton>
        </Tooltip>
      </div>
    </header>
  )
}
