import { ZoomIn } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Menu } from '@/components/Menu'
import { Spinner } from '@/components/Spinner'
import { delirUI } from '@/domain/delir'
import { useActiveComposition } from '@/hooks/useActiveComposition'
import { usePreviewFrame } from '@/hooks/usePreviewFrame'
import { usePreviewState } from '@/hooks/usePreviewState'
import { useViewport } from '@/hooks/useViewport'
import { frameToTimeCode } from '@/utils/Timecode'
import { VolumeControl } from './VolumeControl'

const SCALE_PERCENTAGES = [50, 100, 150, 200, 250, 300]

export const PreviewView = () => {
  const activeComp = useActiveComposition()
  const { isWaiting } = usePreviewState()
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current!
    const styles = getComputedStyle(container)
    return delirUI.view.mount(container, {
      outline: styles.getPropertyValue('--keyframe-active'),
      handle: styles.getPropertyValue('--foreground'),
      snapLine: styles.getPropertyValue('--warn'),
    })
  }, [])

  return (
    <div className="relative flex h-full flex-col" tabIndex={-1}>
      <div className="absolute top-0 z-1 flex h-7 w-full items-center border-b border-border-dim bg-background/70 px-2 text-xs">
        {activeComp?.name}
      </div>
      <div ref={containerRef} className="min-h-0 flex-1 overflow-hidden" />
      <div className="absolute bottom-0 z-1 flex h-7 w-full items-center gap-2 border-t border-border-dim bg-background/70 px-2 text-xs">
        <ScaleMenu />
        <div className="tabular-nums">{activeComp ? <Timecode framerate={activeComp.framerate} /> : '--:--:--:--'}</div>
        {isWaiting && <Spinner $size="sm" />}
        <div className="ml-auto">
          <VolumeControl />
        </div>
      </div>
    </div>
  )
}

const Timecode = ({ framerate }: { framerate: number }) => frameToTimeCode(usePreviewFrame(), framerate)

const ScaleMenu = () => {
  const { scale } = useViewport()

  return (
    <Menu.Root>
      <Menu.Trigger className="flex items-center gap-1 px-1 py-0.5 text-xs">
        <ZoomIn size={14} />
        {Math.round(scale * 100)}%
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="top" align="start" sideOffset={4}>
          <Menu.Popup className="min-w-24">
            {SCALE_PERCENTAGES.map((percentage) => (
              <Menu.Item key={percentage} className="text-xs" onClick={() => delirUI.view.setScale(percentage / 100)}>
                {percentage}%
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
