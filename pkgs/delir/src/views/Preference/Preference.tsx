import { useFleurContext, useStore } from '@fleur/react'
import { useState } from 'react'
import { Button } from '@/components/Button'
import { Checkbox } from '@/components/Checkbox'
import { Dialog } from '@/components/Dialog'
import { FormSection } from '@/components/FormSection'
import { SimpleSelect } from '@/components/SimpleSelect'
import * as PreferenceOps from '@/domain/Preference/operations'
import type { Language } from '@/domain/Preference/PreferenceStore'
import { getAllPreferences, getLanguage } from '@/domain/Preference/selectors'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'
import { DevelopmentPluginPane } from './Panes/Development/Plugin'

type PanelName = 'general' | 'renderer-general' | 'development-plugin'

export const Preference = ({ onClose }: { onClose: () => void }) => {
  const t = useTranslation()
  const [activePanel, setActivePanel] = useState<PanelName>('general')

  return (
    <div className="flex h-full">
      <nav className="w-44 flex-none border-r border-border/50 bg-background-dark p-3">
        <SidebarHeader>{t('preference.sidebar.app')}</SidebarHeader>
        <SidebarItem active={activePanel === 'general'} onClick={() => setActivePanel('general')}>
          {t('preference.sidebar.general')}
        </SidebarItem>

        <SidebarHeader>{t('preference.sidebar.renderer')}</SidebarHeader>
        <SidebarItem active={activePanel === 'renderer-general'} onClick={() => setActivePanel('renderer-general')}>
          {t('preference.sidebar.rendererGeneral')}
        </SidebarItem>

        <SidebarHeader>{t('preference.sidebar.devel')}</SidebarHeader>
        <SidebarItem active={activePanel === 'development-plugin'} onClick={() => setActivePanel('development-plugin')}>
          {t('preference.sidebar.develPlugin')}
        </SidebarItem>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          {activePanel === 'general' && <GeneralPane />}
          {activePanel === 'renderer-general' && <RendererGeneralPane />}
          {activePanel === 'development-plugin' && <DevelopmentPluginPane />}
        </div>
        <div className="flex flex-none justify-end px-6 pb-4">
          <Button $variant="secondary" $size="sm" onClick={onClose}>
            {t('preference.close')}
          </Button>
        </div>
      </div>
    </div>
  )
}

const SidebarHeader = ({ children }: { children: string }) => (
  <div className="mb-2 text-xs font-bold text-muted-foreground/70 not-first:mt-6">{children}</div>
)

const SidebarItem = ({ active, children, onClick }: { active: boolean; children: string; onClick: () => void }) => (
  <button
    type="button"
    className={twm(
      'block w-full rounded px-2 py-1 text-left outline-none hover:bg-muted-hover focus-visible:ring-2 focus-visible:ring-accent',
      active && 'bg-accent text-accent-foreground hover:bg-accent',
    )}
    onClick={onClick}
  >
    {children}
  </button>
)

// Named in their own languages, to be found by those who can't read the current one
const LANGUAGE_OPTIONS: { value: Language; label: string }[] = [
  { value: 'ja', label: '日本語' },
  { value: 'en', label: 'English' },
]

const GeneralPane = () => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const language = useStore(getLanguage)

  const handleChangeLanguage = useEventCallback((value: string | null) => {
    executeOperation(PreferenceOps.setLanguage, value as Language)
  })

  return (
    <>
      <Dialog.Title className="mb-4">{t('preference.general.title')}</Dialog.Title>
      <FormSection as="div" className="w-48" label={t('preference.general.language')}>
        <SimpleSelect items={LANGUAGE_OPTIONS} value={language} onValueChange={handleChangeLanguage} />
      </FormSection>
    </>
  )
}

const RendererGeneralPane = () => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const { ignoreMissingEffect } = useStore((getStore) => ({
    ignoreMissingEffect: getAllPreferences(getStore).renderer.ignoreMissingEffect,
  }))

  const handleChange = useEventCallback((ignore: boolean) => {
    executeOperation(PreferenceOps.setRendererIgnoreMissingEffectPreference, { ignore })
  })

  return (
    <>
      <Dialog.Title className="mb-4">{t('preference.rendererGeneral.title')}</Dialog.Title>
      <label className="flex items-center gap-2">
        <Checkbox checked={ignoreMissingEffect} onCheckedChange={handleChange} />
        {t('preference.rendererGeneral.ignoreMissingEffect')}
      </label>
      <small className="mt-2 block text-sm text-muted-foreground/70">
        {t('preference.rendererGeneral.ignoreMissingEffectDesc')}
      </small>
    </>
  )
}
