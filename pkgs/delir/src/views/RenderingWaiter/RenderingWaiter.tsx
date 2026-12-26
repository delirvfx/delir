import { useStore } from '@fleur/react'
import { type RenderingProgress, RenderingStep } from '@ragg/deream'
import { useEffect, useState } from 'react'
import { Button } from '@/components/Button'
import { Spinner } from '@/components/Spinner'
import RendererStore from '@/domain/Renderer/RendererStore'
import parrot from './parrot.gif'
import t from './RenderingWaiter.i18n'

const getStatusText = ({ step, progression }: RenderingProgress) => {
  switch (step) {
    case RenderingStep.Started:
      return t(t.k.step.started)
    case RenderingStep.Rendering:
      return t(t.k.step.rendering, { progression: Math.floor(progression * 100) })
    case RenderingStep.Encoding:
      return t(t.k.step.encoding)
    case RenderingStep.Completed:
      return t(t.k.step.completed)
  }
}

export const RenderingWaiter = () => {
  const [show, setShow] = useState(true)

  const { inRendering, status } = useStore((getStore) => ({
    inRendering: getStore(RendererStore).isInRendering(),
    status: getStore(RendererStore).getExportingState(),
  }))

  useEffect(() => {
    setShow(true)
  }, [inRendering])

  if (!show || !status) return null

  const isCompleted = status.step === RenderingStep.Completed

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background-dark/80 transition-opacity platform-mac:top-7 starting:opacity-0">
      <div className="flex items-center gap-4 text-2xl">
        {isCompleted ? <img className="h-[3em]" src={parrot} alt="" /> : <Spinner $size="lg" />}
        {getStatusText(status)}
      </div>
      {isCompleted && (
        <Button $size="sm" onClick={() => setShow(false)}>
          {t(t.k.close)}
        </Button>
      )}
    </div>
  )
}
