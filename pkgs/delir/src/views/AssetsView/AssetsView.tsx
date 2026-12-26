import type { PublicEntity } from '@delirvfx/core2'
import { File, FileAudio, FileImage, FileVideo, Film, type LucideIcon, Plus } from 'lucide-react'
import { extname } from 'pathe'
import { type ChangeEvent, type DragEvent, useState } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import { Droppable } from '@/components/Droppable'
import { FakeInput } from '@/components/FakeInput'
import { IconButton } from '@/components/IconButton'
import { useModalMounter } from '@/components/ModalOwner'
import { delir } from '@/domain/delir'
import { changeActiveComposition, setDragEntity } from '@/domain/Editor/operations'
import * as ProjectOps from '@/domain/Project/operations'
import { useChildIds } from '@/hooks/useChildIds'
import { useEntities } from '@/hooks/useEntities'
import { usePreviewState } from '@/hooks/usePreviewState'
import { assetFile } from '@/infra/assetFile'
import {
  CompositionSettingModal,
  type CompositionSettingResult,
} from '@/modals/CompositionSettingModal/CompositionSettingModal'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'

const HEADER_CLASS_NAME =
  'flex h-7 flex-none items-center justify-between pr-1 pl-2.5 text-[11px] font-semibold text-muted-foreground/70'
const ROW_CLASS_NAME = 'flex h-6 items-center gap-2 rounded-sm px-1.5 hover:bg-foreground/5'
/** Supplementary information at the end of a row */
const DETAIL_CLASS_NAME = 'flex-none text-[10px] text-muted-foreground/50'

const ASSET_ICONS: Record<string, LucideIcon> = {
  mp4: FileVideo,
  webm: FileVideo,
  webp: FileImage,
  png: FileImage,
  gif: FileImage,
  jpg: FileImage,
  jpeg: FileImage,
  mp3: FileAudio,
  wav: FileAudio,
}

export const AssetsView = () => (
  <div className="flex size-full min-h-0 flex-col text-xs" tabIndex={-1}>
    <CompositionList />
    <AssetList />
  </div>
)

const CompositionList = () => {
  const t = useTranslation()
  const { mountModal } = useModalMounter()
  const compositions = useEntities('compositions', useChildIds('compositions'))
  const { compositionId: openedId } = usePreviewState()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)

  const createComposition = useEventCallback(async () => {
    const result = await mountModal<CompositionSettingResult | false>((resolve) => (
      <CompositionSettingModal onClose={resolve} />
    ))

    if (result) ProjectOps.createComposition(result)
  })

  const openSetting = async (composition: PublicEntity<'compositions'>) => {
    const result = await mountModal<CompositionSettingResult | false>((resolve) => (
      <CompositionSettingModal composition={composition} onClose={resolve} />
    ))

    if (result) delir.commands.compositions.update(composition.id, result)
  }

  const createMenuItem = (
    <ContextMenu.Item onClick={createComposition}>{t('assetsView.compositions.contextMenu.create')}</ContextMenu.Item>
  )

  return (
    <>
      <header className={HEADER_CLASS_NAME}>
        <h1>{t('assetsView.compositions.title')}</h1>
        <IconButton
          $variant="ghost"
          $size="xs"
          aria-label={t('assetsView.compositions.contextMenu.create')}
          onClick={createComposition}
        >
          <Plus size={12} />
        </IconButton>
      </header>
      <ContextMenu.Root>
        <ContextMenu.Trigger className="max-h-2/5 min-h-14 flex-none overflow-y-auto px-1 pb-2 [scrollbar-width:thin]">
          {compositions.map((comp) => (
            <ContextMenu.Root key={comp.id}>
              <ContextMenu.Trigger
                className={twm(ROW_CLASS_NAME, comp.id === selectedId && 'bg-foreground/15 hover:bg-foreground/15')}
                onClick={() => setSelectedId(comp.id)}
                onDoubleClick={() => changeActiveComposition(comp.id)}
              >
                <Film
                  size={14}
                  className={twm('flex-none', comp.id === openedId ? 'text-keyframe-active' : 'opacity-60')}
                />
                <div className="min-w-0 flex-1 truncate">
                  {/* Mounted only while renaming, because it would take the double click that opens the composition */}
                  {comp.id === renamingId ? (
                    <FakeInput
                      $size="sm"
                      value={comp.name}
                      placeholder={t('assetsView.compositions.namePlaceHolder')}
                      editing
                      onEditingChange={(editing) => setRenamingId(editing ? comp.id : null)}
                      onChange={(name) => delir.commands.compositions.update(comp.id, { name: name ?? '' })}
                    />
                  ) : (
                    comp.name || t('assetsView.compositions.namePlaceHolder')
                  )}
                </div>
                <span className={DETAIL_CLASS_NAME}>
                  {comp.width}×{comp.height}
                </span>
              </ContextMenu.Trigger>
              <ContextMenu.Portal>
                <ContextMenu.Positioner>
                  {/* Focus must stay on the name input that the rename item opens */}
                  <ContextMenu.Popup finalFocus={false}>
                    <ContextMenu.Item onClick={() => setRenamingId(comp.id)}>
                      {t('assetsView.compositions.contextMenu.rename')}
                    </ContextMenu.Item>
                    <ContextMenu.Item onClick={() => delir.commands.compositions.remove(comp.id)}>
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
  const assets = useEntities('assets', useChildIds('assets'))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)

  const addAsset = async (file: globalThis.File) => {
    delir.commands.assets.add({
      name: file.name,
      fileType: extname(file.name).slice(1),
      path: await assetFile.importFile(file),
    })
  }

  const handleDrop = useEventCallback(({ dataTransfer }: DragEvent<HTMLDivElement>) => {
    for (const item of dataTransfer.items) {
      if (item.webkitGetAsEntry()?.isFile) void addAsset(item.getAsFile()!)
    }
  })

  const handleSelectFiles = useEventCallback(({ target }: ChangeEvent<HTMLInputElement>) => {
    for (const file of target.files!) void addAsset(file)
    target.value = ''
  })

  const replaceAsset = async (asset: PublicEntity<'assets'>) => {
    const file = await pickFile(`.${asset.fileType}`)
    if (!file) return

    delir.commands.assets.update(asset.id, {
      fileType: extname(file.name).slice(1),
      path: await assetFile.importFile(file),
    })
  }

  return (
    <>
      <header className={twm(HEADER_CLASS_NAME, 'border-t border-border-dim')}>
        <h1>{t('assetsView.assets.title')}</h1>
        <label className="flex size-5 items-center justify-center rounded-sm text-foreground hover:bg-background">
          <Plus size={12} />
          <input type="file" className="hidden" onChange={handleSelectFiles} multiple />
        </label>
      </header>
      <Droppable className="min-h-0 flex-1 overflow-y-auto px-1 pb-2 [scrollbar-width:thin]" onDrop={handleDrop}>
        {assets.length === 0 && (
          <p className="flex h-full items-center justify-center p-4 text-center text-muted-foreground/50">
            {t('assetsView.assets.empty')}
          </p>
        )}
        {assets.map((asset) => (
          <ContextMenu.Root key={asset.id}>
            <ContextMenu.Trigger
              className={twm(ROW_CLASS_NAME, asset.id === selectedId && 'bg-foreground/15 hover:bg-foreground/15')}
              draggable
              onClick={() => setSelectedId(asset.id)}
              onDoubleClick={() => setRenamingId(asset.id)}
              onDragStart={() => setDragEntity({ type: 'asset', assetId: asset.id })}
              onDragEnd={() => setDragEntity(null)}
            >
              <AssetIcon fileType={asset.fileType} />
              <div className="min-w-0 flex-1 truncate">
                {asset.id === renamingId ? (
                  <FakeInput
                    $size="sm"
                    value={asset.name}
                    placeholder={t('assetsView.assets.namePlaceHolder')}
                    editing
                    onEditingChange={(editing) => setRenamingId(editing ? asset.id : null)}
                    onChange={(name) => delir.commands.assets.update(asset.id, { name: name ?? '' })}
                  />
                ) : (
                  asset.name || t('assetsView.assets.namePlaceHolder')
                )}
              </div>
              <span className={twm(DETAIL_CLASS_NAME, 'uppercase')}>{asset.fileType}</span>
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
                  <ContextMenu.Item onClick={() => navigator.clipboard.writeText(`delir:${asset.id}`)}>
                    {t('assetsView.assets.contextMenu.copyAssetURI')}
                  </ContextMenu.Item>
                  <ContextMenu.Separator />
                  <ContextMenu.Item
                    // TODO: Check references
                    onClick={() => delir.commands.assets.remove(asset.id)}
                  >
                    {t('assetsView.assets.contextMenu.remove')}
                  </ContextMenu.Item>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>
        ))}
      </Droppable>
    </>
  )
}

/** Null when cancelled */
const pickFile = (accept: string) =>
  new Promise<globalThis.File | null>((resolve) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept })
    input.onchange = () => resolve(input.files![0])
    input.oncancel = () => resolve(null)
    input.click()
  })

const AssetIcon = ({ fileType }: { fileType: string }) => {
  const Icon = ASSET_ICONS[fileType] ?? File
  return <Icon size={14} className="flex-none opacity-60" />
}
