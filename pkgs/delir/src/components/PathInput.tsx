import { FolderOpen } from 'lucide-react'
import { getDisplayPath } from '@/infra/fileSystem'
import { twm } from '@/utils/tailwind'

interface Props {
  value: string | null
  placeholder?: string
  /** Expected to open a native file dialog */
  onClick: () => void
}

export const PathInput = ({ value, placeholder = '...', onClick }: Props) => (
  <button
    type="button"
    className="flex h-9 w-full items-center gap-2 rounded-md border border-border bg-muted/50 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent"
    onClick={onClick}
  >
    <span className={twm('min-w-0 flex-1 truncate text-left', !value && 'text-muted-foreground/60')}>
      {(value && getDisplayPath(value)) || placeholder}
    </span>
    <FolderOpen size={14} className="shrink-0 text-muted-foreground" />
  </button>
)
