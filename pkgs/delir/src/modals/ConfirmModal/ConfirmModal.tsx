import { Button } from '@/components/Button'
import { Dialog } from '@/components/Dialog'

/** Asks whether to continue. Resolves to false when it is dismissed. */
export const ConfirmModal = ({
  message,
  confirmLabel,
  cancelLabel,
  onClose,
}: {
  message: string
  confirmLabel: string
  cancelLabel: string
  onClose: (confirmed: boolean) => void
}) => (
  <Dialog.Root open onOpenChange={(open) => !open && onClose(false)}>
    <Dialog.Content>
      <Dialog.Title className="mb-6 text-base">{message}</Dialog.Title>
      <div className="flex justify-end gap-2">
        <Button $variant="secondary" $size="sm" onClick={() => onClose(false)}>
          {cancelLabel}
        </Button>
        <Button $size="sm" onClick={() => onClose(true)}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog.Content>
  </Dialog.Root>
)
