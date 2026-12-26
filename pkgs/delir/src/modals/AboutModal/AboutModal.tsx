import { Tabs } from '@base-ui/react/tabs'
import { version as coreVersion } from '@delirvfx/core2/package.json'
import { Button } from '@/components/Button'
import { Dialog } from '@/components/Dialog'
import { ExternalLink } from '@/components/ExternalLink'
import { getRuntimeDescription } from '@/infra/appWindow'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { version as appVersion } from '../../../package.json'
import dependencies from './licenses.json'

const TAB_CLASS_NAME =
  'border-b border-transparent py-1 text-sm outline-none transition-colors data-active:border-accent'
const LINK_CLASS_NAME = 'text-link hover:underline'

export const AboutModal = ({ onClose }: { onClose: () => void }) => {
  const t = useTranslation()
  const handleOpenChange = useEventCallback((open: boolean) => {
    if (!open) onClose()
  })

  return (
    <Dialog.Root open onOpenChange={handleOpenChange}>
      <Dialog.Content className="w-2xl">
        <Tabs.Root defaultValue="about">
          <Tabs.List className="mb-4 flex gap-4">
            <Tabs.Tab value="about" className={TAB_CLASS_NAME}>
              About
            </Tabs.Tab>
            <Tabs.Tab value="licenses" className={TAB_CLASS_NAME}>
              Licenses
            </Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="about" data-selectable>
            <h1 className="mb-4 border-b border-foreground pb-2 text-3xl">
              Delir<small className="ml-4 text-base">{appVersion}</small>
            </h1>
            <dl className="grid grid-cols-[6rem_1fr] gap-y-2">
              <dt>Contact</dt>
              <dd>
                <ExternalLink className={LINK_CLASS_NAME} href="https://twitter.com/@DelirVFX">
                  Twitter: @DelirVFX
                </ExternalLink>
              </dd>

              <dt>GitHub</dt>
              <dd>
                <ExternalLink className={LINK_CLASS_NAME} href="https://github.com/delirvfx/delir">
                  https://github.com/delirvfx/delir
                </ExternalLink>
              </dd>

              <dt>Discord</dt>
              <dd>
                <ExternalLink className={LINK_CLASS_NAME} href="https://discord.gg/rrr2z2E">
                  DelirVFX
                </ExternalLink>
              </dd>

              <dt>Runtime</dt>
              <dd>
                {getRuntimeDescription()}
                <br />
                @delirvfx/core2: {coreVersion}
              </dd>
            </dl>
          </Tabs.Panel>
          <Tabs.Panel value="licenses">
            <div className="mb-2">{t('aboutModal.licenses.title')}</div>
            <div className="max-h-[30vh] columns-2 overflow-auto">
              {dependencies.map(({ name, url }) => (
                <ExternalLink key={name} className={`block ${LINK_CLASS_NAME}`} href={url}>
                  {name}
                </ExternalLink>
              ))}
            </div>
          </Tabs.Panel>
        </Tabs.Root>
        <div className="mt-6 flex justify-end">
          <Button $variant="secondary" $size="sm" onClick={onClose}>
            {t('aboutModal.close')}
          </Button>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  )
}
