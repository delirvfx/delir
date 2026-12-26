import { useFleurContext, useStore } from '@fleur/react'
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
import EditorStore from '@/domain/Editor/EditorStore'
import * as EditorOps from '@/domain/Editor/operations'
import { getActiveComp } from '@/domain/Editor/selectors'
import * as RendererOps from '@/domain/Renderer/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { AboutModal } from '@/modals/AboutModal/AboutModal'
import { ImportPackModal, type ImportPackResponse } from '@/modals/ImportPackModal/ImportPackModal'
import { type RenderingOption, RenderingSettingModal } from '@/modals/RenderingSettingModal/RenderingSettingModal'
import { useEventCallback } from '@/utils/hooks'
import { Platform } from '@/utils/platform'
import { uiActionCopy, uiActionCut, uiActionPaste, uiActionRedo, uiActionUndo } from '@/utils/UIActions'
import type { AppMenuItem } from '../../../electron/NativeApi'
import t from './AppMenu.i18n'

const PROJECT_FILE_FILTER = { name: 'Delir Project File', extensions: ['delir'] }

interface MenuItem {
  label: string
  icon: LucideIcon
  click: () => void
  accelerator?: string
  /** Makes the native menu item perform a standard action instead of `click` */
  role?: AppMenuItem['role']
  enabled?: boolean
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
  const { executeOperation, getStore } = useFleurContext()
  const { mountModal } = useModalMounter()
  const [devToolsFocused, setDevToolsFocused] = useState(false)
  const { activeComp, previewPlaying } = useStore((getStore) => ({
    activeComp: getStore(EditorStore).getState().activeComp,
    previewPlaying: getStore(RendererStore).previewPlaying,
  }))

  useEffect(() => {
    const handleFocus = () => setDevToolsFocused(false)
    window.addEventListener('focus', handleFocus)
    const unsubscribe = native.window.onDevToolsFocused(() => setDevToolsFocused(true))

    return () => {
      window.removeEventListener('focus', handleFocus)
      unsubscribe()
    }
  }, [])

  const confirmDiscardProject = async ({
    confirm,
    ...buttons
  }: typeof t.k.modals.openProject | typeof t.k.modals.newProject) => {
    if (!getStore(EditorStore).getState().project) return true

    const pressedButton = await native.dialog.showMessageBox({
      type: 'question',
      message: t(confirm),
      buttons: [t(buttons.continue), t(buttons.cancel)],
      defaultId: 0,
      cancelId: 1,
    })
    return pressedButton === 0
  }

  const handleOpenAbout = useEventCallback(() => {
    void mountModal<void>((resolve) => <AboutModal onClose={resolve} />)
  })

  const handleOpenPreference = useEventCallback(() => {
    executeOperation(EditorOps.changePreferenceOpenState, { open: true })
  })

  const handleNewProject = useEventCallback(async () => {
    if (!(await confirmDiscardProject(t.k.modals.newProject))) return
    executeOperation(EditorOps.newProject)
  })

  const handleOpenProject = useEventCallback(async () => {
    if (!(await confirmDiscardProject(t.k.modals.openProject))) return

    const [path] = await native.dialog.showOpenDialog({
      title: t(t.k.modals.openProject.title),
      filters: [PROJECT_FILE_FILTER],
      properties: ['openFile'],
    })
    if (path) executeOperation(EditorOps.openProject, { path })
  })

  const handleSaveAs = useEventCallback(async () => {
    const path = await native.dialog.showSaveDialog({
      title: t(t.k.modals.saveAs.title),
      buttonLabel: t(t.k.modals.saveAs.save),
      filters: [PROJECT_FILE_FILTER],
    })
    if (path) executeOperation(EditorOps.saveProject, { path })
  })

  const handleSave = useEventCallback(async () => {
    const { projectPath } = getStore(EditorStore).getState()
    if (!projectPath) return handleSaveAs()
    executeOperation(EditorOps.saveProject, { path: projectPath })
  })

  const handleImportProjectPack = useEventCallback(async () => {
    if (!(await confirmDiscardProject(t.k.modals.openProject))) return

    const result = await mountModal<ImportPackResponse>((resolve) => <ImportPackModal onClose={resolve} />)
    if (result.cancelled) return
    executeOperation(EditorOps.importProjectPack, { src: result.src, dist: result.dist })
  })

  const handleExportProjectPack = useEventCallback(async () => {
    const dist = await native.dialog.showSaveDialog({
      title: t(t.k.modals.exportProject.title),
      buttonLabel: t(t.k.modals.exportProject.save),
      filters: [{ name: 'Delir project package', extensions: ['delirpp'] }],
    })
    if (dist) executeOperation(EditorOps.exportProjectPack, { dist })
  })

  const handleRendering = useEventCallback(async () => {
    const comp = getActiveComp(getStore)
    if (!comp) return

    const result = await mountModal<RenderingOption | false>((resolve) => <RenderingSettingModal onClose={resolve} />)
    if (!result) return

    executeOperation(RendererOps.renderDestinate, {
      compositionId: comp.id,
      destPath: result.destination,
      encodingOption: result.encodingOption,
    })
  })

  const handleTogglePreview = useEventCallback(() => {
    if (previewPlaying) {
      executeOperation(RendererOps.stopPreview)
      return
    }

    executeOperation(RendererOps.startPreview, {
      compositionId: activeComp!.id,
      beginFrame: getStore(EditorStore).getState().currentPreviewFrame,
    })
  })

  const handleOpenPluginDirectory = useEventCallback(() => {
    executeOperation(EditorOps.openPluginDirectory)
  })

  const handleUndo = useEventCallback(() => uiActionUndo(executeOperation))
  const handleRedo = useEventCallback(() => uiActionRedo(executeOperation))

  const menus = useMemo((): Menu[] => {
    // DevTools has no access to the handlers of the app, only roles work on it
    const roleOnDevTools = (role: AppMenuItem['role']) => (devToolsFocused ? role : undefined)

    return [
      {
        label: 'Delir',
        groups: [
          [{ label: t(t.k.appMenu.about), icon: Info, click: handleOpenAbout }],
          [
            {
              label: t(t.k.appMenu.preference),
              icon: Settings,
              accelerator: 'CmdOrCtrl+,',
              click: handleOpenPreference,
            },
            { label: t(t.k.appMenu.openPluginDir), icon: FolderCog, click: handleOpenPluginDirectory },
          ],
          [
            {
              label: t(t.k.appMenu.quit),
              icon: LogOut,
              accelerator: 'CmdOrCtrl+Q',
              role: 'quit',
              click: native.window.quitApp,
            },
          ],
        ],
      },
      {
        label: t(t.k.file.label),
        groups: [
          [
            { label: t(t.k.file.newProject), icon: FilePlus, accelerator: 'CmdOrCtrl+N', click: handleNewProject },
            { label: t(t.k.file.openProject), icon: FolderOpen, accelerator: 'CmdOrCtrl+O', click: handleOpenProject },
          ],
          [
            { label: t(t.k.file.save), icon: Save, accelerator: 'CmdOrCtrl+S', click: handleSave },
            { label: t(t.k.file.saveAs), icon: FileDown, accelerator: 'CmdOrCtrl+Shift+S', click: handleSaveAs },
          ],
          [
            { label: t(t.k.file.importProjectPack), icon: PackageOpen, click: handleImportProjectPack },
            { label: t(t.k.file.exportProjectPack), icon: PackagePlus, click: handleExportProjectPack },
          ],
          [
            {
              label: t(t.k.file.rendering),
              icon: Clapperboard,
              accelerator: 'CmdOrCtrl+Shift+R',
              enabled: !!activeComp,
              click: handleRendering,
            },
          ],
        ],
      },
      {
        label: t(t.k.edit.label),
        groups: [
          [
            {
              label: t(t.k.edit.undo),
              icon: Undo,
              accelerator: 'CmdOrCtrl+Z',
              role: roleOnDevTools('undo'),
              click: handleUndo,
            },
            {
              label: t(t.k.edit.redo),
              icon: Redo,
              accelerator: Platform.isMacOS ? 'CmdOrCtrl+Shift+Z' : 'CmdOrCtrl+Y',
              role: roleOnDevTools('redo'),
              click: handleRedo,
            },
          ],
          [
            {
              label: t(t.k.edit.cut),
              icon: Scissors,
              accelerator: 'CmdOrCtrl+X',
              role: roleOnDevTools('cut'),
              click: uiActionCut,
            },
            {
              label: t(t.k.edit.copy),
              icon: Copy,
              accelerator: 'CmdOrCtrl+C',
              role: roleOnDevTools('copy'),
              click: uiActionCopy,
            },
            {
              label: t(t.k.edit.paste),
              icon: ClipboardPaste,
              accelerator: 'CmdOrCtrl+V',
              role: roleOnDevTools('paste'),
              click: uiActionPaste,
            },
            {
              label: t(t.k.edit.selectAll),
              icon: TextSelect,
              accelerator: 'CmdOrCtrl+A',
              role: 'selectAll',
              click: () => document.execCommand('selectAll'),
            },
          ],
        ],
      },
      {
        label: t(t.k.preview.label),
        groups: [
          [
            {
              label: previewPlaying ? t(t.k.preview.pause) : t(t.k.preview.play),
              icon: previewPlaying ? Pause : Play,
              enabled: !!activeComp,
              click: handleTogglePreview,
            },
          ],
        ],
      },
      {
        label: t(t.k.develop.label),
        groups: [
          [
            {
              label: t(t.k.develop.reload),
              icon: RotateCw,
              accelerator: 'CmdOrCtrl+R',
              role: 'reload',
              click: () => location.reload(),
            },
            {
              label: t(t.k.develop.toggleDevTool),
              icon: Bug,
              accelerator: 'CmdOrCtrl+Alt+I',
              role: 'toggleDevTools',
              click: native.window.toggleDevTools,
            },
          ],
        ],
      },
    ]
  }, [previewPlaying, activeComp, devToolsFocused])

  useEffect(() => {
    native.menu.setApplicationMenu(
      menus.map(({ label, groups }) => ({ label, submenu: groups.flatMap(toNativeMenuItems) })),
    )
  }, [menus])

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

const toNativeMenuItems = (items: MenuItem[], groupIndex: number): AppMenuItem[] => [
  ...(groupIndex > 0 ? [{ type: 'separator' as const }] : []),
  // Icons can't be sent to the main process
  ...items.map(({ icon, ...item }) => item),
]

const MAC_KEY_SYMBOLS: Record<string, string> = { CmdOrCtrl: '⌘', Shift: '⇧', Alt: '⌥' }
const MAC_MODIFIER_ORDER = ['Alt', 'Shift', 'CmdOrCtrl']

const formatAccelerator = (accelerator: string) => {
  const keys = accelerator.split('+')
  if (!Platform.isMacOS) return keys.map((key) => (key === 'CmdOrCtrl' ? 'Ctrl' : key)).join('+')

  const modifiers = MAC_MODIFIER_ORDER.filter((modifier) => keys.includes(modifier))
  return [...modifiers.map((modifier) => MAC_KEY_SYMBOLS[modifier]), keys.at(-1)].join('')
}
