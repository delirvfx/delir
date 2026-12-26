import { useFleurContext, useStore } from '@fleur/react'
import { Volume1, Volume2, VolumeX } from 'lucide-react'
import { useRef } from 'react'
import { IconButton } from '@/components/IconButton'
import { Slider } from '@/components/Slider'
import * as PreferenceOps from '@/domain/Preference/operations'
import { getAudioVolume } from '@/domain/Preference/selectors'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'

/** Mute button that reveals a volume slider while it is hovered, focused or dragged */
export const VolumeControl = () => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const { volume } = useStore((getStore) => ({ volume: getAudioVolume(getStore) }))

  // The app may be launched muted, then there is no volume to go back to
  const volumeBeforeMute = useRef(100)
  if (volume > 0) volumeBeforeMute.current = volume

  const setVolume = useEventCallback((volume: number) => {
    executeOperation(PreferenceOps.setAudioVolume, volume)
  })

  const isMuted = volume === 0
  const VolumeIcon = isMuted ? VolumeX : volume < 50 ? Volume1 : Volume2

  return (
    <div className="group/volume flex items-center">
      <div className="flex w-0 items-center gap-2 overflow-hidden opacity-0 transition-[width,opacity] duration-150 group-hover/volume:w-32 group-hover/volume:opacity-100 group-has-focus-visible/volume:w-32 group-has-focus-visible/volume:opacity-100 has-data-dragging:w-32 has-data-dragging:opacity-100">
        <span className="w-9 flex-none text-right tabular-nums text-muted-foreground">{volume}%</span>
        <Slider aria-label={t('volumeControl.volume')} value={volume} min={0} max={100} onValueChange={setVolume} />
      </div>
      <IconButton
        $variant="ghost"
        $size="xs"
        className="ml-1"
        aria-label={isMuted ? t('volumeControl.unmute') : t('volumeControl.mute')}
        onClick={() => setVolume(isMuted ? volumeBeforeMute.current : 0)}
      >
        <VolumeIcon size={14} />
      </IconButton>
    </div>
  )
}
