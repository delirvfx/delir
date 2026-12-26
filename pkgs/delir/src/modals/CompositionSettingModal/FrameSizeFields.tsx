import { ArrowLeftRight, Lock, LockOpen } from 'lucide-react'
import { useState } from 'react'
import { FormSection } from '@/components/FormSection'
import { IconButton } from '@/components/IconButton'
import { Input } from '@/components/Input'
import { SimpleSelect } from '@/components/SimpleSelect'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'

/** Text of the inputs, which can be empty while typing */
export interface FrameSizeText {
  width: string
  height: string
}

const PRESETS = [
  { name: 'fullHD', width: 1920, height: 1080 },
  { name: 'hd', width: 1280, height: 720 },
  { name: 'uhd4k', width: 3840, height: 2160 },
  { name: 'vertical', width: 1080, height: 1920 },
  { name: 'square', width: 1080, height: 1080 },
] as const

const CUSTOM = 'custom'

/** Inputs of the frame size, which keep the aspect ratio while it is locked */
export const FrameSizeFields = ({
  width,
  height,
  onChange,
}: FrameSizeText & { onChange: (size: FrameSizeText) => void }) => {
  const t = useTranslation()
  // Kept apart from the size, so that rounding doesn't change the ratio little by little
  const [lockedRatio, setLockedRatio] = useState<number | null>(Number(width) / Number(height))
  const preset = PRESETS.find((preset) => preset.width === Number(width) && preset.height === Number(height))

  const handleChangeWidth = useEventCallback((width: string) => {
    onChange({ width, height: lockedRatio && Number(width) > 0 ? toLength(Number(width) / lockedRatio) : height })
  })

  const handleChangeHeight = useEventCallback((height: string) => {
    onChange({ width: lockedRatio && Number(height) > 0 ? toLength(Number(height) * lockedRatio) : width, height })
  })

  const handleSelectPreset = useEventCallback((name: string | null) => {
    const selected = PRESETS.find((preset) => preset.name === name)
    if (!selected) return
    if (lockedRatio) setLockedRatio(selected.width / selected.height)
    onChange({ width: String(selected.width), height: String(selected.height) })
  })

  const handleToggleLock = useEventCallback(() => {
    const ratio = Number(width) / Number(height)
    setLockedRatio(lockedRatio || !(ratio > 0 && Number.isFinite(ratio)) ? null : ratio)
  })

  const handleSwap = useEventCallback(() => {
    if (lockedRatio) setLockedRatio(1 / lockedRatio)
    onChange({ width: height, height: width })
  })

  return (
    <>
      <FormSection as="div" label={t('compositionSettingModal.fields.frameSize')}>
        <SimpleSelect
          $size="sm"
          value={preset?.name ?? CUSTOM}
          items={[
            ...PRESETS.map(({ name, width, height }) => ({
              value: name,
              label: `${t(`compositionSettingModal.values.frameSize.${name}`)}  ${width} × ${height}`,
            })),
            { value: CUSTOM, label: t('compositionSettingModal.values.frameSize.custom') },
          ]}
          onValueChange={handleSelectPreset}
        />
      </FormSection>
      <div className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-1">
        <Input
          type="number"
          $size="sm"
          min={1}
          required
          aria-label={t('compositionSettingModal.fields.width')}
          value={width}
          onValueChange={handleChangeWidth}
        />
        <IconButton
          $variant="ghost"
          $size="sm"
          $pressed={lockedRatio !== null}
          // The icon is replaced on click, and pressing a removed element counts as pressing outside of the dialog
          className="*:pointer-events-none"
          aria-label={t('compositionSettingModal.lockAspectRatio')}
          title={t('compositionSettingModal.lockAspectRatio')}
          onClick={handleToggleLock}
        >
          {lockedRatio === null ? <LockOpen size={14} /> : <Lock size={14} />}
        </IconButton>
        <Input
          type="number"
          $size="sm"
          min={1}
          required
          aria-label={t('compositionSettingModal.fields.height')}
          value={height}
          onValueChange={handleChangeHeight}
        />
        <IconButton
          $variant="ghost"
          $size="sm"
          aria-label={t('compositionSettingModal.swapSize')}
          title={t('compositionSettingModal.swapSize')}
          onClick={handleSwap}
        >
          <ArrowLeftRight size={14} />
        </IconButton>
      </div>
    </>
  )
}

const toLength = (value: number) => String(Math.max(1, Math.round(value)))
