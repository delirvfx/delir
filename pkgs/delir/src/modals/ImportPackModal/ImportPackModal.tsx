import { useState } from 'react'
import { Button } from '@/components/Button'
import { Dialog } from '@/components/Dialog'
import { FormSection } from '@/components/FormSection'
import { PathInput } from '@/components/PathInput'
import { useTranslation } from '@/locales'
import { useEventCallback, useValidation } from '@/utils/hooks'

export type ImportPackResponse =
  | { cancelled: true }
  | {
      cancelled: false
      src: string
      dist: string
    }

export const ImportPackModal = ({ onClose }: { onClose: (result: ImportPackResponse) => void }) => {
  const t = useTranslation()
  const [src, setSrc] = useState<string | null>(null)
  const [dist, setDist] = useState<string | null>(null)

  const { errors, isValid } = useValidation((errors) => {
    errors.src = src == null ? t('importPackModal.errors.requireImportFile') : null
    errors.dist = dist == null ? t('importPackModal.errors.requireExportDir') : null
  })

  const handleClickSrc = useEventCallback(async () => {
    const [path] = await native.dialog.showOpenDialog({
      filters: [{ name: 'Delir project package', extensions: ['delirpp'] }],
      properties: ['openFile'],
    })
    if (path) setSrc(path)
  })

  const handleClickDist = useEventCallback(async () => {
    const [path] = await native.dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
    if (path) setDist(path)
  })

  const handleOpenChange = useEventCallback((open: boolean) => {
    if (!open) onClose({ cancelled: true })
  })

  const handleClickSubmit = useEventCallback(() => {
    if (!isValid()) return
    onClose({ cancelled: false, src: src!, dist: dist! })
  })

  return (
    <Dialog.Root open onOpenChange={handleOpenChange}>
      <Dialog.Content className="w-xl">
        <Dialog.Title>{t('importPackModal.title')}</Dialog.Title>

        <div className="flex flex-col gap-4">
          <FormSection as="div" label={`${t('importPackModal.importing')} *`} error={errors.src}>
            <PathInput value={src} onClick={handleClickSrc} />
          </FormSection>

          <FormSection as="div" label={`${t('importPackModal.extracting')} *`} error={errors.dist}>
            <PathInput value={dist} onClick={handleClickDist} />
          </FormSection>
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
