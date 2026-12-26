import type { ElementType, ReactNode } from 'react'
import { twm } from '@/utils/tailwind'

interface Props {
  label: ReactNode
  /** Use other than `label` when the content has multiple or non-input controls */
  as?: ElementType
  error?: string | null
  className?: string
  children?: ReactNode
}

export const FormSection = ({ label, as: Container = 'label', error, className, children }: Props) => (
  <Container className={twm('block', className)}>
    <span className="mb-1 block text-xs text-muted-foreground">{label}</span>
    {children}
    {error && <span className="mt-1 block text-xs text-red-400">{error}</span>}
  </Container>
)
