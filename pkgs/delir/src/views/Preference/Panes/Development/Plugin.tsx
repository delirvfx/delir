import { useSnapshot } from 'valtio'
import { Button } from '@/components/Button'
import { FormSection } from '@/components/FormSection'
import { setDevPluginDirectories } from '@/domain/Preference/operations'
import { preferenceState } from '@/domain/Preference/preferenceState'
import { useEventCallback } from '@/utils/hooks'
import t from './Plugin.i18n'

export const DevelopmentPluginPane = () => {
  const { pluginDirs } = useSnapshot(preferenceState).develop

  const handleAdd = useEventCallback(async () => {
    const added = await native.dialog.showOpenDialog({ properties: ['openDirectory', 'multiSelections'] })
    if (added.length > 0) await setDevPluginDirectories([...pluginDirs, ...added])
  })

  const handleRemove = useEventCallback((removalDir: string) =>
    setDevPluginDirectories(pluginDirs.filter((dir) => dir !== removalDir)),
  )

  return (
    <>
      <h2 className="mb-6 text-2xl font-bold">{t(t.k.title)}</h2>
      <FormSection as="div" label={t(t.k.watchesTitle)}>
        <div className="mt-2 flex flex-col gap-1 rounded bg-background-dark p-2">
          {pluginDirs.length === 0 ? (
            <div className="p-1 text-muted-foreground/60">{t(t.k.noEntry)}</div>
          ) : (
            pluginDirs.map((dir) => (
              <div key={dir} className="flex items-center justify-between rounded p-1 hover:bg-foreground/8">
                <span className="min-w-0 truncate">{dir}</span>
                <Button $variant="secondary" $size="sm" onClick={() => handleRemove(dir)}>
                  {t(t.k.remove)}
                </Button>
              </div>
            ))
          )}
        </div>
        <Button className="mt-2" $size="sm" onClick={handleAdd}>
          {t(t.k.add)}
        </Button>
      </FormSection>
    </>
  )
}
