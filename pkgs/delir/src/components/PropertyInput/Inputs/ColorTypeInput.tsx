import * as Delir from '@delirvfx/core'
import { useState } from 'react'
import { Button } from '@/components/Button'
import { ColorPicker2 } from '@/components/ColorPicker2'
import { Popover } from '@/components/Popover'
import { useTranslation } from '@/locales'
import type { Color, RGBColor } from '@/utils/color'
import { useEventCallback } from '@/utils/hooks'

type DelirColor = Delir.Values.ColorRGB | Delir.Values.ColorRGBA

interface Props {
  value: DelirColor
  alpha: boolean
  onChange: (value: DelirColor) => void
}

export const ColorTypeInput = ({ value, alpha, onChange }: Props) => {
  const t = useTranslation()
  const [currentColor, setColor] = useState<Color>(() => toPickerColor(value))
  const [opened, setOpened] = useState(false)

  const handleDiscard = useEventCallback(() => {
    setColor(toPickerColor(value))
    setOpened(false)
  })

  const handleOpenChange = useEventCallback<NonNullable<Popover.OnOpenChange>>((open, { reason }) => {
    // Pressing outside must not discard the edits
    if (reason === 'outside-press' || reason === 'focus-out') return
    if (!open) return handleDiscard()
    setColor(toPickerColor(value))
    setOpened(true)
  })

  const handleClickOk = useEventCallback(() => {
    onChange(toDelirColor(currentColor as RGBColor, alpha))
    setOpened(false)
  })

  return (
    <Popover.Root open={opened} onOpenChange={handleOpenChange}>
      <Popover.Trigger>
        <button
          type="button"
          className="inline-block size-4.5 rounded-sm border border-border align-middle"
          style={{ backgroundColor: value.toCSSColor() }}
        />
      </Popover.Trigger>
      <Popover.Content side="right">
        <div className="w-60">
          <ColorPicker2.Root color={currentColor} onColorChange={setColor}>
            <ColorPicker2.Saturation />
            <div className="flex flex-col gap-2 py-3">
              <ColorPicker2.Hue />
              {alpha && <ColorPicker2.Alpha />}
              <div className="flex items-center justify-between">
                <ColorPicker2.EyeDropper />
                <ColorPicker2.HexInput />
              </div>
            </div>
          </ColorPicker2.Root>
          <div className="flex justify-end gap-2">
            <Button $variant="secondary" $size="sm" onClick={handleDiscard}>
              {t('propertyInput.discard')}
            </Button>
            <Button $size="sm" onClick={handleClickOk}>
              {t('propertyInput.ok')}
            </Button>
          </div>
        </div>
      </Popover.Content>
    </Popover.Root>
  )
}

const toPickerColor = (color: DelirColor): RGBColor => ({
  type: 'rgb',
  r: color.r / 255,
  g: color.g / 255,
  b: color.b / 255,
  a: 'a' in color ? color.a : 1,
})

const toDelirColor = ({ r, g, b, a }: RGBColor, alpha: boolean): DelirColor => {
  const [red, green, blue] = [r, g, b].map((channel) => Math.round(channel * 255))
  return alpha ? new Delir.Values.ColorRGBA(red, green, blue, a) : new Delir.Values.ColorRGB(red, green, blue)
}
