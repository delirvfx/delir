import { useSnapshot } from 'valtio'
import { Button } from '@/components/Button'
import { Dialog } from '@/components/Dialog'
import { FormSection } from '@/components/FormSection'
import { setDevPluginDirectories } from '@/domain/Preference/operations'
import { preferenceState } from '@/domain/Preference/preferenceState'
import { pickPluginDirectories } from '@/infra/pluginDirectory'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'

export const DevelopmentPluginPane = () => {
  const t = useTranslation()
  const { pluginDirs } = useSnapshot(preferenceState).develop

  const handleAdd = useEventCallback(async () => {
    const added = await pickPluginDirectories()
    if (added.length > 0) await setDevPluginDirectories([...pluginDirs, ...added])
  })

  const handleRemove = useEventCallback((removalDir: string) =>
    setDevPluginDirectories(pluginDirs.filter((dir) => dir !== removalDir)),
  )

  return (
    <>
      <Dialog.Title className="mb-4">{t('pluginPreference.title')}</Dialog.Title>
      <FormSection as="div" label={t('pluginPreference.watchesTitle')}>
        <div className="mt-2 flex flex-col gap-1 rounded bg-background-dark p-2">
          {pluginDirs.length === 0 ? (
            <div className="p-1 text-muted-foreground/60">{t('pluginPreference.noEntry')}</div>
          ) : (
            pluginDirs.map((dir) => (
              <div key={dir} className="flex items-center justify-between rounded p-1 hover:bg-foreground/8">
                <span className="min-w-0 truncate">{dir}</span>
                <Button $variant="secondary" $size="sm" onClick={() => handleRemove(dir)}>
                  {t('pluginPreference.remove')}
                </Button>
              </div>
            ))
          )}
        </div>
        <Button className="mt-2" $size="sm" onClick={handleAdd}>
          {t('pluginPreference.add')}
        </Button>
      </FormSection>
    </>
  )
}
