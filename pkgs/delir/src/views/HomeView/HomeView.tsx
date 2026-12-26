import { FilePlus, FolderOpen, type LucideIcon, PackageOpen, X } from 'lucide-react'
import { useSnapshot } from 'valtio'
import { Button } from '@/components/Button'
import { Dialog } from '@/components/Dialog'
import { editorState } from '@/domain/Editor/editorState'
import { changeHomeOpenState } from '@/domain/Editor/operations'
import { useChildIds } from '@/hooks/useChildIds'
import { useTranslation } from '@/locales'
import { useProjectOpener } from '../AppView/useProjectOpener'

/** Where a launch without a project starts: making one, or opening one */
export const HomeView = () => {
  const t = useTranslation()
  const { homeOpened, projectPath } = useSnapshot(editorState)
  const { confirmDiscardProject, createProject, pickProjectFile, openProjectPack } = useProjectOpener()
  // Without a project, there is nothing behind the dialog to go back to
  const isDismissible = useChildIds('compositions').length > 0 || projectPath !== null

  /** The dialog gives way to the questions of the step, and comes back when it is cancelled */
  const leaveBy = async (operation: 'openProject' | 'newProject', run: () => Promise<boolean>) => {
    changeHomeOpenState(false)
    const isDone = (await confirmDiscardProject(operation)) && (await run())
    if (!isDone) changeHomeOpenState(true)
  }

  return (
    <Dialog.Root open={homeOpened} onOpenChange={(open) => (open || isDismissible) && changeHomeOpenState(open)}>
      <Dialog.Content className="flex w-88 flex-col overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-border/30 px-4 py-3">
          <Dialog.Title className="mb-0 text-sm font-medium">Delir</Dialog.Title>
          {isDismissible && (
            <Dialog.Close
              className="rounded p-1 transition-colors hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-accent"
              aria-label={t('home.close')}
            >
              <X size={16} />
            </Dialog.Close>
          )}
        </div>

        <div className="space-y-5 p-4">
          <section className="space-y-2">
            <h3 className="text-sm font-medium">{t('home.create')}</h3>
            <HomeButton
              $variant="default"
              icon={FilePlus}
              label={t('menu.file.newProject')}
              onClick={() => leaveBy('newProject', createProject)}
            />
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-medium">{t('home.open')}</h3>
            <HomeButton
              icon={FolderOpen}
              label={t('menu.file.openProject')}
              onClick={() => leaveBy('openProject', pickProjectFile)}
            />
            <HomeButton
              icon={PackageOpen}
              label={t('menu.file.importProjectPack')}
              onClick={() => leaveBy('openProject', () => openProjectPack(null))}
            />
          </section>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  )
}

const HomeButton = ({
  icon: Icon,
  label,
  $variant = 'secondary',
  onClick,
}: {
  icon: LucideIcon
  label: string
  $variant?: 'default' | 'secondary'
  onClick: () => void
}) => (
  <Button $variant={$variant} $size="sm" className="w-full justify-center gap-2" onClick={onClick}>
    <Icon size={14} />
    {label}
  </Button>
)
