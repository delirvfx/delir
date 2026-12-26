import { useRef } from 'react'
import { Button } from '@/components/Button'
import { Dialog } from '@/components/Dialog'

/** Asks whether to do what loses something. Resolves to false when it is dismissed. */
export const ConfirmModal = ({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onClose,
}: {
  title: string
  /** What is lost */
  message: string
  confirmLabel: string
  cancelLabel: string
  onClose: (confirmed: boolean) => void
}) => {
  const contentRef = useRef<HTMLDivElement>(null)

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose(false)}>
      {/* Neither of the buttons is focused at first, so that a stray Enter doesn't answer the question */}
      <Dialog.Content className="w-[360px] p-5" initialFocus={contentRef}>
        <div ref={contentRef} tabIndex={-1} className="outline-none">
          <Dialog.Title className="mb-1 text-sm">{title}</Dialog.Title>
          <Dialog.Description className="mb-5 text-xs">{message}</Dialog.Description>
          <div className="flex justify-end gap-2">
            <Button $variant="secondary" $size="sm" onClick={() => onClose(false)}>
              {cancelLabel}
            </Button>
            <Button $variant="destructive" $size="sm" onClick={() => onClose(true)}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  )
}
