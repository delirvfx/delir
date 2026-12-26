import type * as Delir from '@delirvfx/core'
import { useFleurContext, useStore } from '@fleur/react'
import { File, FileAudio, FileImage, FileVideo, Film, Plus } from 'lucide-react'
import { extname } from 'pathe'
import { type ChangeEvent, type DragEvent, useState } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import { Droppable } from '@/components/Droppable'
import { FakeInput } from '@/components/FakeInput'
import { IconButton } from '@/components/IconButton'
import { useModalMounter } from '@/components/ModalOwner'
import * as EditorOps from '@/domain/Editor/operations'
import * as ProjectOps from '@/domain/Project/operations'
import { getProject } from '@/domain/Project/selectors'
import {
  CompositionSettingModal,
  type CompositionSettingResult,
} from '@/modals/CompositionSettingModal/CompositionSettingModal'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'

export const AssetsView = () => (
  <div className="flex size-full min-h-0 flex-col text-xs" tabIndex={-1}>
    <CompositionList />
    <AssetList />
  </div>
)

const CompositionList = () => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const { mountModal } = useModalMounter()
  const project = useStore((getStore) => getProject(getStore))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)

  const createComposition = useEventCallback(async () => {
    const result = await mountModal<CompositionSettingResult | false>((resolve) => (
      <CompositionSettingModal onClose={resolve} />
    ))

    if (!result) return
    executeOperation(ProjectOps.createComposition, result as Delir.Entity.Composition)
  })

  const openSetting = async (composition: Delir.Entity.Composition) => {
    const result = await mountModal<CompositionSettingResult | false>((resolve) => (
      <CompositionSettingModal composition={composition} onClose={resolve} />
    ))

    if (!result) return
    executeOperation(ProjectOps.modifyComposition, { compositionId: composition.id, patch: result })
  }

  const createMenuItem = (
    <ContextMenu.Item onClick={createComposition}>{t('assetsView.compositions.contextMenu.create')}</ContextMenu.Item>
  )

  return (
    <>
      <h1 className="flex w-full flex-none items-center gap-1 px-2 py-1">
        {t('assetsView.compositions.title')}
        <IconButton
          $variant="ghost"
          $size="xs"
          aria-label={t('assetsView.compositions.contextMenu.create')}
          onClick={createComposition}
        >
          <Plus size={12} />
        </IconButton>
      </h1>
      <ContextMenu.Root>
        <ContextMenu.Trigger className="min-h-0 w-full flex-1 overflow-x-hidden overflow-y-auto [scrollbar-width:thin]">
          <table className="w-full table-fixed border-t border-border">
            <thead>
              <tr className="border-b border-border">
                <td className="w-8 p-0.5" />
                <td className="p-0.5">{t('assetsView.compositions.name')}</td>
              </tr>
            </thead>
            <tbody>
              {project?.compositions.map((comp) => (
                <ContextMenu.Root key={comp.id}>
                  <ContextMenu.Trigger
                    render={<tr />}
                    className={twm('transition-colors duration-100', comp.id === selectedId && 'bg-foreground/20')}
                    onClick={() => setSelectedId(comp.id)}
                    onDoubleClick={() =>
                      executeOperation(EditorOps.changeActiveComposition, { compositionId: comp.id })
                    }
                  >
                    <td className="p-0.5">
                      <Film size={14} className="mx-auto" />
                    </td>
                    <td className="truncate p-0.5">
                      {/* Mounted only while renaming, because it would take the double click that opens the composition */}
                      {comp.id === renamingId ? (
                        <FakeInput
                          $size="sm"
                          value={comp.name}
                          placeholder={t('assetsView.compositions.namePlaceHolder')}
                          editing
                          onEditingChange={(editing) => setRenamingId(editing ? comp.id : null)}
                          onChange={(name) =>
                            executeOperation(ProjectOps.modifyComposition, {
                              compositionId: comp.id,
                              patch: { name: name ?? '' },
                            })
                          }
                        />
                      ) : (
                        comp.name || t('assetsView.compositions.namePlaceHolder')
                      )}
                    </td>
                  </ContextMenu.Trigger>
                  <ContextMenu.Portal>
                    <ContextMenu.Positioner>
                      {/* Focus must stay on the name input that the rename item opens */}
                      <ContextMenu.Popup finalFocus={false}>
                        <ContextMenu.Item onClick={() => setRenamingId(comp.id)}>
                          {t('assetsView.compositions.contextMenu.rename')}
                        </ContextMenu.Item>
                        <ContextMenu.Item
                          onClick={() => executeOperation(ProjectOps.removeComposition, { compositionId: comp.id })}
                        >
                          {t('assetsView.compositions.contextMenu.remove')}
                        </ContextMenu.Item>
                        <ContextMenu.Item onClick={() => openSetting(comp)}>
                          {t('assetsView.compositions.contextMenu.preference')}
                        </ContextMenu.Item>
                        <ContextMenu.Separator />
                        {createMenuItem}
                      </ContextMenu.Popup>
                    </ContextMenu.Positioner>
                  </ContextMenu.Portal>
                </ContextMenu.Root>
              ))}
            </tbody>
          </table>
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>{createMenuItem}</ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    </>
  )
}

const AssetList = () => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const project = useStore((getStore) => getProject(getStore))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)

  const addAsset = (file: globalThis.File) => {
    executeOperation(ProjectOps.addAsset, {
      name: file.name,
      fileType: extname(file.name).slice(1),
      path: `file://${native.fs.getPathForFile(file)}`,
    })
  }

  const handleDrop = useEventCallback(({ dataTransfer }: DragEvent<HTMLDivElement>) => {
    for (const item of dataTransfer.items) {
      if (item.webkitGetAsEntry()?.isFile) addAsset(item.getAsFile()!)
    }
  })

  const handleSelectFiles = useEventCallback(({ target }: ChangeEvent<HTMLInputElement>) => {
    for (const file of target.files!) addAsset(file)
    target.value = ''
  })

  const replaceAsset = async (asset: Delir.Entity.Asset) => {
    const [filePath] = await native.dialog.showOpenDialog({
      filters: [{ name: asset.fileType, extensions: [asset.fileType] }],
      properties: ['openFile'],
    })
    if (!filePath) return

    executeOperation(ProjectOps.modifyAsset, {
      assetId: asset.id,
      patch: { fileType: extname(filePath).slice(1), path: `file://${filePath}` },
    })
  }

  return (
    <>
      <h1 className="flex w-full flex-none items-center gap-1 border-t border-border px-2 py-1">
        {t('assetsView.assets.title')}
        <label className="flex size-5 items-center justify-center rounded-sm hover:bg-muted">
          <Plus size={12} />
          <input type="file" className="hidden" onChange={handleSelectFiles} multiple />
        </label>
      </h1>
      <Droppable
        className="min-h-0 w-full flex-3 overflow-x-hidden overflow-y-auto [scrollbar-width:thin]"
        onDrop={handleDrop}
      >
        <table className="w-full table-fixed border-t border-border">
          <thead>
            <tr className="border-b border-border">
              <td className="w-8 p-0.5" />
              <td className="p-0.5">{t('assetsView.assets.name')}</td>
              <td className="w-16 p-0.5">{t('assetsView.assets.fileType')}</td>
            </tr>
          </thead>
          <tbody>
            {project?.assets.map((asset) => (
              <ContextMenu.Root key={asset.id}>
                <ContextMenu.Trigger
                  render={<tr />}
                  className={twm('transition-colors duration-100', asset.id === selectedId && 'bg-foreground/20')}
                  draggable
                  onClick={() => setSelectedId(asset.id)}
                  onDragStart={() =>
                    // FIXME: Use assetId instead of Asset instance
                    executeOperation(EditorOps.setDragEntity, { entity: { type: 'asset', asset } })
                  }
                  onDragEnd={() => executeOperation(EditorOps.clearDragEntity)}
                >
                  <td className="p-0.5 [&>svg]:mx-auto">
                    <AssetIcon fileType={asset.fileType} />
                  </td>
                  <td className="truncate p-0.5">
                    <FakeInput
                      $size="sm"
                      value={asset.name}
                      placeholder="Unnamed Asset"
                      editing={asset.id === renamingId}
                      onEditingChange={(editing) => setRenamingId(editing ? asset.id : null)}
                      onChange={(name) =>
                        executeOperation(ProjectOps.modifyAsset, { assetId: asset.id, patch: { name: name ?? '' } })
                      }
                    />
                  </td>
                  <td className="truncate p-0.5">{asset.fileType}</td>
                </ContextMenu.Trigger>
                <ContextMenu.Portal>
                  <ContextMenu.Positioner>
                    {/* Focus must stay on the name input that the rename item opens */}
                    <ContextMenu.Popup finalFocus={false}>
                      <ContextMenu.Item onClick={() => setRenamingId(asset.id)}>
                        {t('assetsView.assets.contextMenu.rename')}
                      </ContextMenu.Item>
                      <ContextMenu.Item onClick={() => replaceAsset(asset)}>
                        {t('assetsView.assets.contextMenu.replace')}
                      </ContextMenu.Item>
                      <ContextMenu.Separator />
                      <ContextMenu.Item
                        // TODO: Check references
                        onClick={() => executeOperation(ProjectOps.removeAsset, { assetId: asset.id })}
                      >
                        {t('assetsView.assets.contextMenu.remove')}
                      </ContextMenu.Item>
                      <ContextMenu.Separator />
                      <ContextMenu.Item onClick={() => native.clipboard.writeText(`delir:${asset.id}`)}>
                        {t('assetsView.assets.contextMenu.copyAssetURI')}
                      </ContextMenu.Item>
                    </ContextMenu.Popup>
                  </ContextMenu.Positioner>
                </ContextMenu.Portal>
              </ContextMenu.Root>
            ))}
          </tbody>
        </table>
      </Droppable>
    </>
  )
}

const AssetIcon = ({ fileType }: { fileType: string }) => {
  switch (fileType) {
    case 'mp4':
    case 'webm':
      return <FileVideo size={14} />

    case 'webp':
    case 'png':
    case 'gif':
    case 'jpg':
    case 'jpeg':
      return <FileImage size={14} />

    case 'mp3':
    case 'wav':
      return <FileAudio size={14} />

    default:
      return <File size={14} />
  }
}
