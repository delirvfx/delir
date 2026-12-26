import type { PublicEntity, RGB } from '@delirvfx/core2/document'
import type { FormEvent } from 'react'
import { Button } from '@/components/Button'
import { Dialog } from '@/components/Dialog'
import { FormSection } from '@/components/FormSection'
import { IconButton } from '@/components/IconButton'
import { Input } from '@/components/Input'
import { ColorTypeInput } from '@/components/PropertyInput/Inputs/ColorTypeInput'
import { SimpleSelect } from '@/components/SimpleSelect'
import { useTranslation } from '@/locales'
import { useEventCallback, useObjectState } from '@/utils/hooks'
import { FramePreview } from './FramePreview'
import { FrameSizeFields } from './FrameSizeFields'

export type CompositionSettingResult = Omit<PublicEntity<'compositions'>, 'id'>

interface Props {
  composition?: PublicEntity<'compositions'>
  onClose: (opts: CompositionSettingResult | false) => void
}

const FRAMERATES = [24, 30, 60]
const SAMPLING_RATES = [48000, 44100]

export const CompositionSettingModal = ({ composition: comp, onClose }: Props) => {
  const t = useTranslation()
  const [values, setValues] = useObjectState({
    name: comp?.name ?? 'New Composition',
    width: String(comp?.width ?? 1920),
    height: String(comp?.height ?? 1080),
    backgroundColor: comp?.backgroundColor ?? ({ type: 'rgb', r: 255, g: 255, b: 255 } satisfies RGB as RGB),
    framerate: String(comp?.framerate ?? 30),
    // Milliseconds are enough to get the same number of frames back
    durationSeconds: String(comp ? Number((comp.durationFrames / comp.framerate).toFixed(3)) : 10),
    samplingRate: comp?.samplingRate ?? SAMPLING_RATES[0],
    audioChannels: String(comp?.audioChannels ?? 2),
  })
  const durationFrames = Math.round(Number(values.framerate) * Number(values.durationSeconds))

  const handleOpenChange = useEventCallback((open: boolean) => {
    if (!open) onClose(false)
  })

  const handleSubmit = useEventCallback((e: FormEvent) => {
    e.preventDefault()

    onClose({
      name: values.name,
      width: Number(values.width),
      height: Number(values.height),
      framerate: Number(values.framerate),
      durationFrames: Math.max(1, durationFrames),
      backgroundColor: values.backgroundColor,
      samplingRate: values.samplingRate,
      audioChannels: Number(values.audioChannels),
    })
  })

  return (
    <Dialog.Root open onOpenChange={handleOpenChange}>
      <Dialog.Content className="w-[520px] p-0">
        <form className="divide-y divide-border-dim *:px-5 *:py-4" onSubmit={handleSubmit}>
          <div>
            <Dialog.Title className="mb-3 text-sm">
              {comp ? t('compositionSettingModal.settingTitle') : t('compositionSettingModal.createTitle')}
            </Dialog.Title>
            <FormSection label={t('compositionSettingModal.fields.compositionName')}>
              <Input
                $size="sm"
                type="text"
                required
                autoFocus
                value={values.name}
                onFocus={(e) => e.currentTarget.select()}
                onValueChange={(name) => setValues({ name })}
              />
            </FormSection>
          </div>

          <div className="grid grid-cols-[auto_1fr] gap-5">
            <FramePreview
              width={Number(values.width)}
              height={Number(values.height)}
              backgroundColor={values.backgroundColor}
            />
            <div className="flex flex-col gap-3">
              <FrameSizeFields width={values.width} height={values.height} onChange={setValues} />
              <div className="flex h-8 items-center justify-between text-xs text-muted-foreground">
                {t('compositionSettingModal.fields.backgroundColor')}
                <ColorTypeInput
                  value={values.backgroundColor}
                  alpha={false}
                  onChange={(color) => setValues({ backgroundColor: color as RGB })}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormSection as="div" label={t('compositionSettingModal.fields.framerate')}>
              <div className="grid grid-cols-[repeat(3,1fr)_1.5fr] gap-1">
                {FRAMERATES.map((framerate) => (
                  <IconButton
                    key={framerate}
                    className="h-8 w-full text-xs"
                    $pressed={Number(values.framerate) === framerate}
                    onClick={() => setValues({ framerate: String(framerate) })}
                  >
                    {framerate}
                  </IconButton>
                ))}
                <Input
                  $size="sm"
                  type="number"
                  min={1}
                  required
                  aria-label={t('compositionSettingModal.fields.framerate')}
                  value={values.framerate}
                  onValueChange={(framerate) => setValues({ framerate })}
                />
              </div>
            </FormSection>
            <FormSection label={t('compositionSettingModal.fields.durationSec')}>
              <Input
                $size="sm"
                type="number"
                min={0.001}
                step="any"
                required
                unit={t('compositionSettingModal.values.frames', { count: durationFrames })}
                value={values.durationSeconds}
                onValueChange={(durationSeconds) => setValues({ durationSeconds })}
              />
            </FormSection>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormSection as="div" label={t('compositionSettingModal.fields.samplingRate')}>
              <SimpleSelect
                $size="sm"
                value={String(values.samplingRate)}
                // The composition can have a rate that isn't in the choices
                items={[...new Set([...SAMPLING_RATES, values.samplingRate])].map((rate) => ({
                  value: String(rate),
                  label: `${rate / 1000} kHz`,
                }))}
                onValueChange={(value: string | null) => setValues({ samplingRate: Number(value) })}
              />
            </FormSection>
            <FormSection as="div" label={t('compositionSettingModal.fields.audioChannels')}>
              <SimpleSelect
                $size="sm"
                value={values.audioChannels}
                items={[
                  { value: '2', label: t('compositionSettingModal.values.audioChannels.stereo') },
                  { value: '1', label: t('compositionSettingModal.values.audioChannels.mono') },
                ]}
                onValueChange={(value: string | null) => setValues({ audioChannels: value! })}
              />
            </FormSection>
          </div>

          <div className="flex justify-end gap-2">
            <Button $variant="secondary" $size="sm" onClick={() => handleOpenChange(false)}>
              {t('compositionSettingModal.cancel')}
            </Button>
            <Button type="submit" $size="sm">
              {comp ? t('compositionSettingModal.apply') : t('compositionSettingModal.create')}
            </Button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  )
}
