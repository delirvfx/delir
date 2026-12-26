import { useModalMounter } from '@/components/ModalOwner'
import { delir } from '@/domain/delir'
import { NotificationTimeouts } from '@/domain/Editor/models'
import { importProjectPack, newProject, notify, openProject, showWholeComposition } from '@/domain/Editor/operations'
import { createComposition } from '@/domain/Project/operations'
import { fileDialog, PROJECT_FILE_TYPE } from '@/infra/fileDialog'
import { canAccessSiblingFiles } from '@/infra/fileSystem'
import { useTranslation } from '@/locales'
import {
  CompositionSettingModal,
  type CompositionSettingResult,
} from '@/modals/CompositionSettingModal/CompositionSettingModal'
import { ConfirmModal } from '@/modals/ConfirmModal/ConfirmModal'
import { ImportPackModal, type ImportPackResponse } from '@/modals/ImportPackModal/ImportPackModal'

/** Steps to replace the current project, with the questions to the user */
export const useProjectOpener = () => {
  const t = useTranslation()
  const { mountModal } = useModalMounter()

  /** Asks only when something was edited */
  const confirmDiscardProject = async (operation: 'openProject' | 'newProject'): Promise<boolean> => {
    if (!delir.history.getState().canUndo) return true

    return mountModal<boolean>((resolve) => (
      <ConfirmModal
        title={t(`menu.modals.${operation}.confirm`)}
        message={t('menu.modals.unsavedChangesLost')}
        confirmLabel={t(`menu.modals.${operation}.continue`)}
        cancelLabel={t(`menu.modals.${operation}.cancel`)}
        onClose={resolve}
      />
    ))
  }

  /** Resolves to whether the project was opened */
  const open = async (run: () => Promise<void>): Promise<boolean> => {
    try {
      await run()
      return true
    } catch (e) {
      notify({
        level: 'error',
        title: t('editor.openFailed'),
        detail: e.message,
        timeout: NotificationTimeouts.userConfirmationNecessary,
      })
      return false
    }
  }

  const openProjectFile = (path: string) => open(() => openProject(path))

  const pickProjectFile = async (): Promise<boolean> => {
    const path = await fileDialog.pickFile({ title: t('menu.modals.openProject.title'), type: PROJECT_FILE_TYPE })
    return path !== null && openProjectFile(path)
  }

  /** A project starts with a composition, because nothing can be placed without it */
  const createProject = async (): Promise<boolean> => {
    const composition = await mountModal<CompositionSettingResult | false>((resolve) => (
      <CompositionSettingModal onClose={resolve} />
    ))
    if (!composition) return false

    newProject()
    showWholeComposition(createComposition(composition))
    delir.history.clear()
    return true
  }

  /** The file is asked for when it is null */
  const openProjectPack = async (src: string | null): Promise<boolean> => {
    // Nothing is left to ask when the app decides where to extract the file
    if (src !== null && !canAccessSiblingFiles) return open(() => importProjectPack({ src, dist: null }))

    const result = await mountModal<ImportPackResponse>((resolve) => (
      <ImportPackModal initialSrc={src} onClose={resolve} />
    ))
    return !result.cancelled && open(() => importProjectPack({ src: result.src, dist: result.dist }))
  }

  return { confirmDiscardProject, createProject, pickProjectFile, openProjectFile, openProjectPack }
}
