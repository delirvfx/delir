import { type KeyboardEvent, useState } from 'react'
import { Button } from '@/components/Button'
import { Popover } from '@/components/Popover'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'

interface Props {
  value: string
  onChange: (value: string) => void
}

export const StringTypeInput = ({ value, onChange }: Props) => {
  const t = useTranslation()
  const [currentValue, setValue] = useState(value)
  const [opened, setOpened] = useState(false)

  const handleDiscard = useEventCallback(() => {
    setValue(value)
    setOpened(false)
  })

  const handleOpenChange = useEventCallback<NonNullable<Popover.OnOpenChange>>((open, { reason }) => {
    // Pressing outside must not discard the edits
    if (reason === 'outside-press' || reason === 'focus-out') return
    if (!open) return handleDiscard()
    setValue(value)
    setOpened(true)
  })

  const handleConfirm = useEventCallback(() => {
    onChange(currentValue)
    setOpened(false)
  })

  const handleKeyDown = useEventCallback((e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') handleConfirm()
  })

  return (
    <Popover.Root open={opened} onOpenChange={handleOpenChange}>
      <Popover.Trigger>
        <button
          type="button"
          className="block h-6 w-full truncate rounded-md border border-border bg-muted/50 px-1.5 text-left text-xs"
        >
          {value}
        </button>
      </Popover.Trigger>
      <Popover.Content>
        <textarea
          className="block h-[6em] w-[30vw] resize rounded-md border border-border bg-muted/50 p-1.5 text-xs outline-none focus:ring-2 focus:ring-accent"
          value={currentValue}
          onChange={(e) => setValue(e.currentTarget.value)}
          onKeyDown={handleKeyDown}
        />
        <div className="mt-2 flex justify-end gap-2">
          <Button $variant="secondary" $size="sm" onClick={handleDiscard}>
            {t('propertyInput.discard')}
          </Button>
          <Button $size="sm" onClick={handleConfirm}>
            {t('propertyInput.okWithShortcutKey')}
          </Button>
        </div>
      </Popover.Content>
    </Popover.Root>
  )
}
