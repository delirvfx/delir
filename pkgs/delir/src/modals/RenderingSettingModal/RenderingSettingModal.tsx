import {
  type AudioCodec,
  CODECS_BY_FORMAT,
  type ContainerFormat,
  canUseAlpha,
  type EncodingOption,
  type VideoCodec,
} from '@ragg/deream'
import { format as formatPath, parse } from 'pathe'
import { Button } from '@/components/Button'
import { Checkbox } from '@/components/Checkbox'
import { Dialog } from '@/components/Dialog'
import { FormSection } from '@/components/FormSection'
import { PathInput } from '@/components/PathInput'
import { SimpleSelect } from '@/components/SimpleSelect'
import { fileDialog } from '@/infra/fileDialog'
import { canAccessSiblingFiles } from '@/infra/fileSystem'
import { useTranslation } from '@/locales'
import { useEventCallback, useObjectState, useValidation } from '@/utils/hooks'

export interface RenderingOption {
  destination: string
  encodingOption: EncodingOption
}

interface Props {
  onClose: (result: RenderingOption | false) => void
}

const VIDEO_CODEC_LABELS: Record<VideoCodec, string> = { avc: 'H.264', hevc: 'H.265', vp9: 'VP9', av1: 'AV1' }

const AUDIO_CODEC_LABELS: Record<AudioCodec, string> = {
  aac: 'AAC',
  opus: 'Opus',
  'pcm-s16': 'PCM (16bit)',
  'pcm-f32': 'PCM (32bit float)',
}

const FORMAT_LABELS: Record<ContainerFormat, string> = { mp4: 'MP4', webm: 'WebM', mov: 'QuickTime' }

const DEFAULT_BITRATES = { vBitrate: 8_000_000, aBitrate: 256_000 }

const PRESETS: { value: string; label: string; option: EncodingOption }[] = [
  {
    value: 'mp4',
    label: 'MP4 (H.264 + AAC)',
    option: { format: 'mp4', vCodec: 'avc', aCodec: 'aac', useAlpha: false, ...DEFAULT_BITRATES },
  },
  {
    value: 'webm',
    label: 'WebM (VP9 + Opus)',
    option: { format: 'webm', vCodec: 'vp9', aCodec: 'opus', useAlpha: false, ...DEFAULT_BITRATES },
  },
  {
    value: 'webmAlpha',
    label: 'WebM (VP9 + Opus, Alpha channel)',
    option: { format: 'webm', vCodec: 'vp9', aCodec: 'opus', useAlpha: true, ...DEFAULT_BITRATES },
  },
]

const FORMAT_ITEMS = Object.entries(FORMAT_LABELS).map(([value, label]) => ({ value, label }))

const AUTO_BITRATE = { value: '', label: 'Auto' }

const VIDEO_BITRATE_ITEMS = [
  AUTO_BITRATE,
  ...[1, 2, 4, 8, 12, 20, 40].map((mbps) => ({ value: String(mbps * 1_000_000), label: `${mbps} Mbps` })),
]

const AUDIO_BITRATE_ITEMS = [
  AUTO_BITRATE,
  ...[128, 192, 256, 320].map((kbps) => ({ value: String(kbps * 1000), label: `${kbps} kbps` })),
]

export const RenderingSettingModal = ({ onClose }: Props) => {
  const t = useTranslation()
  const [encoding, setEncoding] = useObjectState<EncodingOption>(PRESETS[0].option)
  const [{ destPath }, setState] = useObjectState({ destPath: '' })

  const { format, vCodec, vBitrate, aCodec, aBitrate, useAlpha } = encoding
  const codecs = CODECS_BY_FORMAT[format]

  const { errors, isValid } = useValidation((errors) => {
    errors.destPath = destPath === '' ? t('renderingSettingModal.errors.destRequired') : null
  })

  const updateEncoding = useEventCallback((patch: Partial<EncodingOption>) => {
    const next = { ...encoding, ...patch }
    const { video, audio } = CODECS_BY_FORMAT[next.format]

    if (!video.includes(next.vCodec)) next.vCodec = video[0]
    if (!audio.includes(next.aCodec)) next.aCodec = audio[0]
    if (!canUseAlpha(next)) next.useAlpha = false
    setEncoding(next)

    if (destPath === '' || next.format === format) return
    // Browsers give access only to the picked file, so another name has to be picked again
    if (!canAccessSiblingFiles) return setState({ destPath: '' })
    const { dir, name } = parse(destPath)
    setState({ destPath: formatPath({ dir, name, ext: `.${next.format}` }) })
  })

  const handleClickDestination = useEventCallback(async () => {
    const path = await fileDialog.pickDestination({ type: { name: FORMAT_LABELS[format], extensions: [format] } })
    if (path) setState({ destPath: path })
  })

  const handleOpenChange = useEventCallback((open: boolean) => {
    if (!open) onClose(false)
  })

  const handleClickStart = useEventCallback(() => {
    if (!isValid()) return
    onClose({ destination: destPath, encodingOption: encoding })
  })

  // No preset is selected once the encoding is customized
  const currentPreset = PRESETS.find(({ option }) =>
    Object.entries(option).every(([key, value]) => encoding[key as keyof EncodingOption] === value),
  )

  return (
    <Dialog.Root open onOpenChange={handleOpenChange}>
      <Dialog.Content className="w-xl">
        <Dialog.Title>{t('renderingSettingModal.title')}</Dialog.Title>

        <div className="flex flex-col gap-4">
          <FormSection as="div" label={t('renderingSettingModal.encodingPreset')}>
            <SimpleSelect
              value={currentPreset?.value ?? null}
              items={PRESETS}
              onValueChange={(value) => updateEncoding(PRESETS.find((preset) => preset.value === value)!.option)}
            />
          </FormSection>

          <FormSection as="div" label={t('renderingSettingModal.saveTo')} error={errors.destPath}>
            <PathInput
              value={destPath}
              placeholder={t('renderingSettingModal.saveToPlaceholder')}
              onClick={handleClickDestination}
            />
          </FormSection>
        </div>

        <h2 className="mt-6 mb-3 text-sm font-medium">{t('renderingSettingModal.advancedOptions')}</h2>

        <div className="grid grid-cols-2 gap-4">
          <FormSection as="div" className="col-span-2" label={t('renderingSettingModal.format')}>
            <SimpleSelect
              value={format}
              items={FORMAT_ITEMS}
              onValueChange={(value) => updateEncoding({ format: value as ContainerFormat })}
            />
          </FormSection>

          <FormSection as="div" label={t('renderingSettingModal.videoCodec')}>
            <SimpleSelect
              value={vCodec}
              items={codecs.video.map((value) => ({ value, label: VIDEO_CODEC_LABELS[value] }))}
              onValueChange={(value) => updateEncoding({ vCodec: value as VideoCodec })}
            />
          </FormSection>
          <FormSection as="div" label={t('renderingSettingModal.bitrate')}>
            <SimpleSelect
              value={String(vBitrate ?? '')}
              items={VIDEO_BITRATE_ITEMS}
              onValueChange={(value) => updateEncoding({ vBitrate: value ? Number(value) : null })}
            />
          </FormSection>

          <label className="col-span-2 flex items-center gap-2 text-xs has-data-disabled:opacity-50">
            <Checkbox
              checked={useAlpha}
              disabled={!canUseAlpha(encoding)}
              onCheckedChange={(checked) => updateEncoding({ useAlpha: checked })}
            />
            {t('renderingSettingModal.useAlpha')}
          </label>

          <FormSection as="div" label={t('renderingSettingModal.audioCodec')}>
            <SimpleSelect
              value={aCodec}
              items={codecs.audio.map((value) => ({ value, label: AUDIO_CODEC_LABELS[value] }))}
              onValueChange={(value) => updateEncoding({ aCodec: value as AudioCodec })}
            />
          </FormSection>
          <FormSection as="div" label={t('renderingSettingModal.bitrate')}>
            <SimpleSelect
              value={aCodec.startsWith('pcm') ? '' : String(aBitrate ?? '')}
              items={AUDIO_BITRATE_ITEMS}
              disabled={aCodec.startsWith('pcm')}
              onValueChange={(value) => updateEncoding({ aBitrate: value ? Number(value) : null })}
            />
          </FormSection>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button $variant="secondary" $size="sm" onClick={() => handleOpenChange(false)}>
            {t('renderingSettingModal.cancel')}
          </Button>
          <Button $size="sm" onClick={handleClickStart}>
            {t('renderingSettingModal.startRendering')}
          </Button>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  )
}
