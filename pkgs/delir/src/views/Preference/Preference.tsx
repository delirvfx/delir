import { useFleurContext, useStore } from '@fleur/react'
import { useState } from 'react'
import { Button } from '@/components/Button'
import { Checkbox } from '@/components/Checkbox'
import * as PreferenceOps from '@/domain/Preference/operations'
import { getAllPreferences } from '@/domain/Preference/selectors'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'
import { DevelopmentPluginPane } from './Panes/Development/Plugin'
import t from './Preference.i18n'

type PanelName = 'renderer-general' | 'development-plugin'

export const Preference = ({ onClose }: { onClose: () => void }) => {
  const [activePanel, setActivePanel] = useState<PanelName>('renderer-general')

  return (
    <div className="flex h-full">
      <div className="flex flex-[1_0_200px] justify-end bg-background-dark app-drag">
        <nav className="w-50 px-4 pt-16 app-no-drag">
          <SidebarHeader>{t(t.k.sidebar.renderer)}</SidebarHeader>
          <SidebarItem active={activePanel === 'renderer-general'} onClick={() => setActivePanel('renderer-general')}>
            {t(t.k.sidebar.rendererGeneral)}
          </SidebarItem>

          <SidebarHeader>{t(t.k.sidebar.devel)}</SidebarHeader>
          <SidebarItem
            active={activePanel === 'development-plugin'}
            onClick={() => setActivePanel('development-plugin')}
          >
            {t(t.k.sidebar.develPlugin)}
          </SidebarItem>
        </nav>
      </div>
      <div className="flex-[1_1_800px] overflow-y-auto">
        <div className="max-w-200 px-8 pt-16 pb-4">
          {activePanel === 'renderer-general' && <RendererGeneralPane />}
          {activePanel === 'development-plugin' && <DevelopmentPluginPane />}
          <div className="mt-8 flex justify-end border-t border-border-dim pt-4">
            <Button $variant="secondary" $size="sm" onClick={onClose}>
              {t(t.k.close)}
            </Button>
          </div>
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

const RendererGeneralPane = () => {
  const { executeOperation } = useFleurContext()
  const { ignoreMissingEffect } = useStore((getStore) => ({
    ignoreMissingEffect: getAllPreferences(getStore).renderer.ignoreMissingEffect,
  }))

  const handleChange = useEventCallback((ignore: boolean) => {
    executeOperation(PreferenceOps.setRendererIgnoreMissingEffectPreference, { ignore })
  })

  return (
    <>
      <h2 className="mb-6 text-2xl font-bold">{t(t.k.rendererGeneral.title)}</h2>
      <label className="flex items-center gap-2">
        <Checkbox checked={ignoreMissingEffect} onCheckedChange={handleChange} />
        {t(t.k.rendererGeneral.ignoreMissingEffect)}
      </label>
      <small className="mt-2 block text-sm text-muted-foreground/70">
        {t(t.k.rendererGeneral.ignoreMissingEffectDesc)}
      </small>
    </>
  )
}
