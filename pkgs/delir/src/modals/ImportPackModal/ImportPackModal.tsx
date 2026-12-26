import { useState } from 'react'
import { Button } from '@/components/Button'
import { Dialog } from '@/components/Dialog'
import { FormSection } from '@/components/FormSection'
import { PathInput } from '@/components/PathInput'
import { fileDialog, pickExportDirectory } from '@/infra/fileDialog'
import { canAccessSiblingFiles } from '@/infra/fileSystem'
import { useTranslation } from '@/locales'
import { useEventCallback, useValidation } from '@/utils/hooks'

export type ImportPackResponse =
  | { cancelled: true }
  | {
      cancelled: false
      src: string
      /** Null when the app decides where to extract */
      dist: string | null
    }

export const ImportPackModal = ({
  initialSrc = null,
  onClose,
}: {
  /** Path of the package that is already chosen */
  initialSrc?: string | null
  onClose: (result: ImportPackResponse) => void
}) => {
  const t = useTranslation()
  const [src, setSrc] = useState(initialSrc)
  const [dist, setDist] = useState<string | null>(null)

  const { errors, isValid } = useValidation((errors) => {
    errors.src = src == null ? t('importPackModal.errors.requireImportFile') : null
    errors.dist = canAccessSiblingFiles && dist == null ? t('importPackModal.errors.requireExportDir') : null
  })

  const handleClickSrc = useEventCallback(async () => {
    const path = await fileDialog.pickFile({ type: { name: 'Delir project package', extensions: ['delirpp'] } })
    if (path) setSrc(path)
  })

  const handleClickDist = useEventCallback(async () => {
    const path = await pickExportDirectory()
    if (path) setDist(path)
  })

  const handleOpenChange = useEventCallback((open: boolean) => {
    if (!open) onClose({ cancelled: true })
  })

  const handleClickSubmit = useEventCallback(() => {
    if (!isValid()) return
    onClose({ cancelled: false, src: src!, dist })
  })

  return (
    <Dialog.Root open onOpenChange={handleOpenChange}>
      <Dialog.Content className="w-xl">
        <Dialog.Title>{t('importPackModal.title')}</Dialog.Title>

        <div className="flex flex-col gap-4">
          <FormSection as="div" label={`${t('importPackModal.importing')} *`} error={errors.src}>
            <PathInput value={src} onClick={handleClickSrc} />
          </FormSection>

          {canAccessSiblingFiles && (
            <FormSection as="div" label={`${t('importPackModal.extracting')} *`} error={errors.dist}>
              <PathInput value={dist} onClick={handleClickDist} />
            </FormSection>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button $variant="secondary" $size="sm" onClick={() => handleOpenChange(false)}>
            {t('importPackModal.buttons.cancel')}
          </Button>
          <Button $size="sm" onClick={handleClickSubmit}>
            {t('importPackModal.buttons.continue')}
          </Button>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  )
}
