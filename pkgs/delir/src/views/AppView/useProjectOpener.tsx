import { useModalMounter } from '@/components/ModalOwner'
import { NotificationTimeouts } from '@/domain/Editor/models'
import { importProjectPack, notify, openProject } from '@/domain/Editor/operations'
import { canAccessSiblingFiles } from '@/infra/fileSystem'
import { useTranslation } from '@/locales'
import { ConfirmModal } from '@/modals/ConfirmModal/ConfirmModal'
import { ImportPackModal, type ImportPackResponse } from '@/modals/ImportPackModal/ImportPackModal'

/** Steps to replace the current project, with the questions to the user */
export const useProjectOpener = () => {
  const t = useTranslation()
  const { mountModal } = useModalMounter()

  const confirmDiscardProject = (operation: 'openProject' | 'newProject') =>
    mountModal<boolean>((resolve) => (
      <ConfirmModal
        message={t(`menu.modals.${operation}.confirm`)}
        confirmLabel={t(`menu.modals.${operation}.continue`)}
        cancelLabel={t(`menu.modals.${operation}.cancel`)}
        onClose={resolve}
      />
    ))

  const open = async (run: () => Promise<void>) => {
    try {
      await run()
    } catch (e) {
      notify({
        level: 'error',
        title: t('editor.openFailed'),
        detail: e.message,
        timeout: NotificationTimeouts.userConfirmationNecessary,
      })
    }
  }

  const openProjectFile = (path: string) => open(() => openProject(path))

  /** The file is asked for when it is null */
  const openProjectPack = async (src: string | null) => {
    // Nothing is left to ask when the app decides where to extract the file
    if (src !== null && !canAccessSiblingFiles) return open(() => importProjectPack({ src, dist: null }))

    const result = await mountModal<ImportPackResponse>((resolve) => (
      <ImportPackModal initialSrc={src} onClose={resolve} />
    ))
    if (!result.cancelled) await open(() => importProjectPack({ src: result.src, dist: result.dist }))
  }

  return { confirmDiscardProject, openProjectFile, openProjectPack }
}
