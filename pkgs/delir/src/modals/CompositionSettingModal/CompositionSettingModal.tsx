import * as Delir from '@delirvfx/core'
import { type ComponentProps, type FormEvent, useId } from 'react'
import { Button } from '@/components/Button'
import { Dialog } from '@/components/Dialog'
import { FormSection } from '@/components/FormSection'
import { Input } from '@/components/Input'
import { SimpleSelect } from '@/components/SimpleSelect'
import { useTranslation } from '@/locales'
import { useEventCallback, useObjectState } from '@/utils/hooks'
import type { SpreadType } from '@/utils/Spread'

export type CompositionSettingResult = Partial<SpreadType<Delir.Entity.Composition>>

interface Props {
  composition?: Delir.Entity.Composition
  onClose: (opts: CompositionSettingResult | false) => void
}

export const CompositionSettingModal = ({ composition: comp, onClose }: Props) => {
  const t = useTranslation()
  const formId = useId()
  const [values, setValues] = useObjectState({
    name: comp?.name ?? 'New Composition',
    width: String(comp?.width ?? 640),
    height: String(comp?.height ?? 360),
    backgroundColor: comp ? toHexColor(comp.backgroundColor) : '#ffffff',
    framerate: String(comp?.framerate ?? 30),
    durationSeconds: String(comp ? comp.durationFrames / comp.framerate : 10),
    samplingRate: String(comp?.samplingRate ?? 48000),
    audioChannels: String(comp?.audioChannels ?? 2),
  })

  const bindInput = (name: keyof typeof values): ComponentProps<typeof Input> => ({
    value: values[name],
    onValueChange: (value) => setValues({ [name]: value }),
    required: true,
    $size: 'sm',
  })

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
      durationFrames: Number(values.framerate) * Number.parseInt(values.durationSeconds, 10),
      backgroundColor: fromHexColor(values.backgroundColor),
      samplingRate: Number(values.samplingRate),
      audioChannels: Number(values.audioChannels),
    })
  })

  return (
    <Dialog.Root open onOpenChange={handleOpenChange}>
      <Dialog.Content>
        <form id={formId} className="grid grid-cols-2 gap-4" onSubmit={handleSubmit}>
          <FormSection className="col-span-2" label={t('compositionSettingModal.fields.compositionName')}>
            <Input type="text" autoFocus {...bindInput('name')} />
          </FormSection>
          <FormSection as="div" className="col-span-2" label={t('compositionSettingModal.fields.dimensions')}>
            <div className="flex items-center gap-2">
              <Input type="number" min={1} {...bindInput('width')} />
              x
              <Input type="number" min={1} {...bindInput('height')} />
            </div>
          </FormSection>
          <FormSection className="col-span-2" label={t('compositionSettingModal.fields.backgroundColor')}>
            <input
              type="color"
              className="block h-8 w-12"
              value={values.backgroundColor}
              onChange={(e) => setValues({ backgroundColor: e.currentTarget.value })}
            />
          </FormSection>
          <FormSection label={t('compositionSettingModal.fields.framerate')}>
            <Input type="number" min={1} unit="fps" {...bindInput('framerate')} />
          </FormSection>
          <FormSection label={t('compositionSettingModal.fields.durationSec')}>
            <Input type="number" min={1} step="any" unit="s" {...bindInput('durationSeconds')} />
          </FormSection>
          <FormSection as="div" label={t('compositionSettingModal.fields.samplingRate')}>
            <SimpleSelect
              $size="sm"
              value={values.samplingRate}
              items={[
                { value: '48000', label: '48000 Hz' },
                { value: '41000', label: '41000 Hz' },
              ]}
              onValueChange={(value: string | null) => setValues({ samplingRate: value! })}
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
        </form>

        <div className="mt-6 flex justify-end gap-2">
          <Button $variant="secondary" $size="sm" onClick={() => handleOpenChange(false)}>
            {t('compositionSettingModal.cancel')}
          </Button>
          <Button type="submit" form={formId} $size="sm">
            {comp ? t('compositionSettingModal.apply') : t('compositionSettingModal.create')}
          </Button>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  )
}

const toHexColor = ({ r, g, b }: Delir.Values.ColorRGB) =>
  `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`

const fromHexColor = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16))
  return new Delir.Values.ColorRGB(r, g, b)
}
