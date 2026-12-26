import type { PublicEntity } from '@delirvfx/core2/document'
import { File, FileAudio, FileImage, FileVideo, type LucideIcon, Unlink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { isAssetAccessible } from '@/domain/Project/isAssetAccessible'
import { useTranslation } from '@/locales'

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

/** Icon for the type of the asset, or a broken link when its file can't be read */
export const AssetIcon = ({ asset: { fileType, path } }: { asset: PublicEntity<'assets'> }) => {
  const t = useTranslation()
  const [missingPath, setMissingPath] = useState<string | null>(null)

  useEffect(() => {
    let isCurrent = true
    void isAssetAccessible(path).then((accessible) => {
      if (isCurrent) setMissingPath(accessible ? null : path)
    })
    return () => {
      isCurrent = false
    }
  }, [path])

  if (missingPath === path) {
    return (
      <span
        className="flex-none text-error"
        role="img"
        aria-label={t('assetsView.assets.missing')}
        title={`${t('assetsView.assets.missing')}\n${path}`}
      >
        <Unlink size={14} />
      </span>
    )
  }

  const Icon = ASSET_ICONS[fileType] ?? File
  return <Icon size={14} className="flex-none opacity-60" />
}
