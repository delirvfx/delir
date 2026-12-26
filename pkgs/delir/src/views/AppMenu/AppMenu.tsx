import {
  Bug,
  Clapperboard,
  ClipboardPaste,
  Copy,
  FileDown,
  FilePlus,
  FolderCog,
  FolderOpen,
  Info,
  LogOut,
  type LucideIcon,
  PackageOpen,
  PackagePlus,
  Pause,
  Play,
  Redo,
  RotateCw,
  Save,
  Scissors,
  Settings,
  TextSelect,
  Undo,
} from 'lucide-react'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { Menubar } from '@/components/Menubar'
import { useModalMounter } from '@/components/ModalOwner'
import { delir } from '@/domain/delir'
import { editorState } from '@/domain/Editor/editorState'
import * as EditorOps from '@/domain/Editor/operations'
import * as RendererOps from '@/domain/Renderer/operations'
import { usePreviewState } from '@/hooks/usePreviewState'
import { type AppMenuItem, appMenu } from '@/infra/appMenu'
import { quitApp, subscribeDevToolsFocused, toggleDevTools } from '@/infra/appWindow'
import { fileDialog } from '@/infra/fileDialog'
import { openUserPluginsDirectory } from '@/infra/pluginDirectory'
import { isElectron } from '@/infra/runtime'
import { useTranslation } from '@/locales'
import { AboutModal } from '@/modals/AboutModal/AboutModal'
import { ConfirmModal } from '@/modals/ConfirmModal/ConfirmModal'
import { ImportPackModal, type ImportPackResponse } from '@/modals/ImportPackModal/ImportPackModal'
import { type RenderingOption, RenderingSettingModal } from '@/modals/RenderingSettingModal/RenderingSettingModal'
import { useEventCallback } from '@/utils/hooks'
import { Platform } from '@/utils/platform'
import {
  uiActionCopy,
  uiActionCut,
  uiActionPaste,
  uiActionRedo,
  uiActionTogglePreview,
  uiActionUndo,
} from '@/utils/UIActions'

const PROJECT_FILE_TYPE = { name: 'Delir Project File', extensions: ['delir'] }

interface MenuItem {
  label: string
  icon: LucideIcon
  click: () => void
  accelerator?: string
  /** Makes the native menu item perform a standard action instead of `click` */
  role?: AppMenuItem['role']
  enabled?: boolean
  /** Controls something that browsers provide by themselves, or don't have */
  electronOnly?: boolean
}

interface Menu {
  label: string
  /** Separators are drawn between groups */
  groups: MenuItem[][]
}

/**
 * Menu bar in the window.
 * The same menus are registered as the native application menu, which provides the keyboard shortcuts.
 */
export const AppMenu = () => {
  const t = useTranslation()
  const { mountModal } = useModalMounter()
  const [devToolsFocused, setDevToolsFocused] = useState(false)
  const { compositionId, isPlaying } = usePreviewState()
  const hasActiveComposition = compositionId !== null

  useEffect(() => {
    const handleFocus = () => setDevToolsFocused(false)
    window.addEventListener('focus', handleFocus)
    const unsubscribe = subscribeDevToolsFocused(() => setDevToolsFocused(true))

    return () => {
      window.removeEventListener('focus', handleFocus)
      unsubscribe()
    }
  }, [])

  const confirmDiscardProject = (operation: 'openProject' | 'newProject') =>
    mountModal<boolean>((resolve) => (
      <ConfirmModal
        message={t(`menu.modals.${operation}.confirm`)}
        confirmLabel={t(`menu.modals.${operation}.continue`)}
        cancelLabel={t(`menu.modals.${operation}.cancel`)}
        onClose={resolve}
      />
    ))

  const handleOpenAbout = useEventCallback(() => {
    void mountModal<void>((resolve) => <AboutModal onClose={resolve} />)
  })

  const handleOpenPreference = useEventCallback(() => {
    EditorOps.changePreferenceOpenState(true)
  })

  const handleNewProject = useEventCallback(async () => {
    if (!(await confirmDiscardProject('newProject'))) return
    EditorOps.newProject()
  })

  const handleOpenProject = useEventCallback(async () => {
    if (!(await confirmDiscardProject('openProject'))) return

    const path = await fileDialog.pickFile({
      title: t('menu.modals.openProject.title'),
      type: PROJECT_FILE_TYPE,
    })
    if (path) await EditorOps.openProject(path)
  })

  const handleSaveAs = useEventCallback(async () => {
    const path = await fileDialog.pickDestination({
      title: t('menu.modals.saveAs.title'),
      buttonLabel: t('menu.modals.saveAs.save'),
      type: PROJECT_FILE_TYPE,
    })
    if (path) await EditorOps.saveProject(path)
  })

  const handleSave = useEventCallback(async () => {
    const { projectPath } = editorState
    if (!projectPath) return handleSaveAs()
    await EditorOps.saveProject(projectPath)
  })

  const handleImportProjectPack = useEventCallback(async () => {
    if (!(await confirmDiscardProject('openProject'))) return

    const result = await mountModal<ImportPackResponse>((resolve) => <ImportPackModal onClose={resolve} />)
    if (result.cancelled) return
    await EditorOps.importProjectPack({ src: result.src, dist: result.dist })
  })

  const handleExportProjectPack = useEventCallback(async () => {
    const dist = await fileDialog.pickDestination({
      title: t('menu.modals.exportProject.title'),
      buttonLabel: t('menu.modals.exportProject.save'),
      type: { name: 'Delir project package', extensions: ['delirpp'] },
    })
    if (dist) await EditorOps.exportProjectPack(dist)
  })

  const handleRendering = useEventCallback(async () => {
    // The native menu can call this just after the composition is closed
    if (!delir.preview.getState().compositionId) return

    const result = await mountModal<RenderingOption | false>((resolve) => <RenderingSettingModal onClose={resolve} />)
    if (!result) return

    await RendererOps.renderDestinate(result.destination, result.encodingOption)
  })

  const menus = useMemo((): Menu[] => {
    // DevTools has no access to the handlers of the app, only roles work on it
    const roleOnDevTools = (role: AppMenuItem['role']) => (devToolsFocused ? role : undefined)

    const menus: Menu[] = [
      {
        label: 'Delir',
        groups: [
          [{ label: t('menu.appMenu.about'), icon: Info, click: handleOpenAbout }],
          [
            {
              label: t('menu.appMenu.preference'),
              icon: Settings,
              accelerator: 'CmdOrCtrl+,',
              click: handleOpenPreference,
            },
            {
              label: t('menu.appMenu.openPluginDir'),
              icon: FolderCog,
              click: openUserPluginsDirectory,
              electronOnly: true,
            },
          ],
          [
            {
              label: t('menu.appMenu.quit'),
              icon: LogOut,
              accelerator: 'CmdOrCtrl+Q',
              role: 'quit',
              click: quitApp,
              electronOnly: true,
            },
          ],
        ],
      },
      {
        label: t('menu.file.label'),
        groups: [
          [
            {
              label: t('menu.file.newProject'),
              icon: FilePlus, // Browsers open a window with this key
              accelerator: isElectron ? 'CmdOrCtrl+N' : undefined,
              click: handleNewProject,
            },
            {
              label: t('menu.file.openProject'),
              icon: FolderOpen,
              accelerator: 'CmdOrCtrl+O',
              click: handleOpenProject,
            },
          ],
          [
            { label: t('menu.file.save'), icon: Save, accelerator: 'CmdOrCtrl+S', click: handleSave },
            { label: t('menu.file.saveAs'), icon: FileDown, accelerator: 'CmdOrCtrl+Shift+S', click: handleSaveAs },
          ],
          [
            { label: t('menu.file.importProjectPack'), icon: PackageOpen, click: handleImportProjectPack },
            { label: t('menu.file.exportProjectPack'), icon: PackagePlus, click: handleExportProjectPack },
          ],
          [
            {
              label: t('menu.file.rendering'),
              icon: Clapperboard,
              accelerator: 'CmdOrCtrl+Shift+R',
              enabled: hasActiveComposition,
              click: handleRendering,
            },
          ],
        ],
      },
      {
        label: t('menu.edit.label'),
        groups: [
          [
            {
              label: t('menu.edit.undo'),
              icon: Undo,
              accelerator: 'CmdOrCtrl+Z',
              role: roleOnDevTools('undo'),
              click: uiActionUndo,
            },
            {
              label: t('menu.edit.redo'),
              icon: Redo,
              accelerator: Platform.isMacOS ? 'CmdOrCtrl+Shift+Z' : 'CmdOrCtrl+Y',
              role: roleOnDevTools('redo'),
              click: uiActionRedo,
            },
          ],
          [
            {
              label: t('menu.edit.cut'),
              icon: Scissors,
              accelerator: 'CmdOrCtrl+X',
              role: roleOnDevTools('cut'),
              click: uiActionCut,
            },
            {
              label: t('menu.edit.copy'),
              icon: Copy,
              accelerator: 'CmdOrCtrl+C',
              role: roleOnDevTools('copy'),
              click: uiActionCopy,
            },
            {
              label: t('menu.edit.paste'),
              icon: ClipboardPaste,
              accelerator: 'CmdOrCtrl+V',
              role: roleOnDevTools('paste'),
              click: uiActionPaste,
            },
            {
              label: t('menu.edit.selectAll'),
              icon: TextSelect,
              accelerator: 'CmdOrCtrl+A',
              role: 'selectAll',
              click: () => document.execCommand('selectAll'),
            },
          ],
        ],
      },
      {
        label: t('menu.preview.label'),
        groups: [
          [
            {
              label: isPlaying ? t('menu.preview.pause') : t('menu.preview.play'),
              icon: isPlaying ? Pause : Play,
              enabled: hasActiveComposition,
              click: uiActionTogglePreview,
            },
          ],
        ],
      },
      {
        label: t('menu.develop.label'),
        groups: [
          [
            {
              label: t('menu.develop.reload'),
              icon: RotateCw,
              accelerator: 'CmdOrCtrl+R',
              role: 'reload',
              click: () => location.reload(),
              electronOnly: true,
            },
            {
              label: t('menu.develop.toggleDevTool'),
              icon: Bug,
              accelerator: 'CmdOrCtrl+Alt+I',
              role: 'toggleDevTools',
              click: toggleDevTools,
              electronOnly: true,
            },
          ],
        ],
      },
    ]
    return isElectron ? menus : removeElectronOnlyItems(menus)
  }, [t, isPlaying, hasActiveComposition, devToolsFocused])

  useEffect(
    () => appMenu.register(menus.map(({ label, groups }) => ({ label, submenu: groups.flatMap(toNativeMenuItems) }))),
    [menus],
  )

  return (
    <Menubar.Root className="app-no-drag">
      {menus.map(({ label, groups }, menuIndex) => (
        <Menubar.Menu
          key={label}
          trigger={menuIndex === 0 ? <span className="text-sm font-semibold text-foreground">{label}</span> : label}
        >
          {groups.map((items, groupIndex) => (
            <Fragment key={groupIndex}>
              {groupIndex > 0 && <Menubar.Separator />}
              {items.map(({ label, icon: Icon, accelerator, enabled = true, click }) => (
                <Menubar.Item
                  key={label}
                  // The event must not be passed on, because functions of `native` can't receive it
                  onClick={() => click()}
                  disabled={!enabled}
                  shortcut={accelerator && formatAccelerator(accelerator)}
                >
                  <Icon size={14} />
                  {label}
                </Menubar.Item>
              ))}
            </Fragment>
          ))}
        </Menubar.Menu>
      ))}
    </Menubar.Root>
  )
}

const removeElectronOnlyItems = (menus: Menu[]): Menu[] =>
  menus
    .map(({ label, groups }) => ({
      label,
      groups: groups.map((items) => items.filter((item) => !item.electronOnly)).filter((items) => items.length > 0),
    }))
    .filter(({ groups }) => groups.length > 0)

const toNativeMenuItems = (items: MenuItem[], groupIndex: number): AppMenuItem[] => [
  ...(groupIndex > 0 ? [{ type: 'separator' as const }] : []),
  // Icons can't be sent to the main process
  ...items.map(({ icon, electronOnly, ...item }) => item),
]

const MAC_KEY_SYMBOLS: Record<string, string> = { CmdOrCtrl: '⌘', Shift: '⇧', Alt: '⌥' }
const MAC_MODIFIER_ORDER = ['Alt', 'Shift', 'CmdOrCtrl']

const formatAccelerator = (accelerator: string) => {
  const keys = accelerator.split('+')
  if (!Platform.isMacOS) return keys.map((key) => (key === 'CmdOrCtrl' ? 'Ctrl' : key)).join('+')

  const modifiers = MAC_MODIFIER_ORDER.filter((modifier) => keys.includes(modifier))
  return [...modifiers.map((modifier) => MAC_KEY_SYMBOLS[modifier]), keys.at(-1)].join('')
}
