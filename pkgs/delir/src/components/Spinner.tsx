import { LoaderCircle } from 'lucide-react'
import { tv } from 'tailwind-variants'

const variants = tv({
  base: 'flex-none animate-spin',
  variants: {
    $size: {
      sm: 'size-4',
      md: 'size-6',
      lg: 'size-8',
    },
  },
  defaultVariants: {
    $size: 'md',
  },
})

export const Spinner = ({ $size }: { $size: keyof typeof variants.variants.$size }) => (
  <LoaderCircle className={variants({ $size })} aria-hidden />
)
