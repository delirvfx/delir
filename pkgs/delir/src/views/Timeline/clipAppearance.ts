import type { ClipId } from '@delirvfx/core2/document'
import { Code, Film, Image, type LucideIcon, Music, SlidersHorizontal, Square, Type } from 'lucide-react'
import { useEntity } from '@/hooks/useEntity'
import { useTrack } from '@/hooks/useTrack'
import { useTranslation } from '@/locales'

/** Written out in full, because Tailwind can't find class names built at runtime */
export const CLIP_APPEARANCES: Record<string, { icon: LucideIcon; normal: string; active: string; tint: string }> = {
  video: { icon: Film, normal: 'bg-media-video', active: 'bg-media-video-active', tint: 'bg-media-video/25' },
  audio: { icon: Music, normal: 'bg-media-audio', active: 'bg-media-audio-active', tint: 'bg-media-audio/25' },
  text: { icon: Type, normal: 'bg-media-text', active: 'bg-media-text-active', tint: 'bg-media-text/25' },
  image: { icon: Image, normal: 'bg-media-image', active: 'bg-media-image-active', tint: 'bg-media-image/25' },
  adjustment: {
    icon: SlidersHorizontal,
    normal: 'bg-media-adjustment',
    active: 'bg-media-adjustment-active',
    tint: 'bg-media-adjustment/25',
  },
  p5js: { icon: Code, normal: 'bg-media-p5js', active: 'bg-media-p5js-active', tint: 'bg-media-p5js/25' },
  solid: { icon: Square, normal: 'bg-media-solid', active: 'bg-media-solid-active', tint: 'bg-media-solid/25' },
}

/** Subscribe to the name that tells the content of a clip: its asset or its text */
export const useClipTitle = (clipId: ClipId): string => {
  const t = useTranslation()
  const clip = useEntity('clips', clipId)
  const source = useTrack(clipId, 'source').at(0)?.value
  const text = useTrack(clipId, 'text').at(0)?.value
  const asset = useEntity('assets', typeof source === 'object' && source?.type === 'asset' ? source.assetId : null)

  if (!clip) return ''
  if (asset?.name) return asset.name
  if (clip.renderer === 'text' && typeof text === 'string' && text.trim()) return text.trim().split('\n')[0]
  return t(`layer.renderers.${clip.renderer}`)
}
