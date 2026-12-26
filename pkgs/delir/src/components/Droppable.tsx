import { type ComponentProps, type DragEvent, useState } from 'react'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'

/** Drop area for files, highlighted while files are dragged over it */
export const Droppable = ({ className, onDragOver, onDragLeave, onDrop, ...props }: ComponentProps<'div'>) => {
  const [dragover, setDragover] = useState(false)

  const handleDragOver = useEventCallback((e: DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return
    setDragover(true)
    onDragOver?.(e)
  })

  const handleDragLeave = useEventCallback((e: DragEvent<HTMLDivElement>) => {
    setDragover(false)
    onDragLeave?.(e)
  })

  const handleDrop = useEventCallback((e: DragEvent<HTMLDivElement>) => {
    setDragover(false)
    onDrop?.(e)
  })

  return (
    <div
      className={twm('transition-colors duration-200', className, dragover && 'bg-foreground/8')}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      {...props}
    />
  )
}
