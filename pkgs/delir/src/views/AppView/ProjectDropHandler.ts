import { useEffect, useRef } from 'react'
import { renderingState } from '@/domain/Renderer/renderingState'
import { getDroppedFilePath } from '@/infra/droppedFile'
import { findDroppedProject } from '@/utils/droppedFiles'
import { useEventCallback } from '@/utils/hooks'
import { useProjectOpener } from './useProjectOpener'

/** Opens a project dropped anywhere on the window */
export const ProjectDropHandler = () => {
  const { confirmDiscardProject, openProjectFile, openProjectPack } = useProjectOpener()
  const isOpening = useRef(false)

  const handleDrop = useEventCallback(async ({ dataTransfer }: DragEvent) => {
    const item = dataTransfer && findDroppedProject(dataTransfer)
    if (!item || isOpening.current || renderingState.isInRendering) return

    isOpening.current = true
    try {
      const { name } = item.getAsFile()!
      const path = await getDroppedFilePath(item)
      if (!(await confirmDiscardProject('openProject'))) return
      if (name.toLowerCase().endsWith('.delirpp')) await openProjectPack(path)
      else await openProjectFile(path)
    } finally {
      isOpening.current = false
    }
  })

  useEffect(() => {
    // Drop areas in the window stop the event from bubbling
    window.addEventListener('drop', handleDrop, { capture: true })
    return () => window.removeEventListener('drop', handleDrop, { capture: true })
  }, [handleDrop])

  return null
}
