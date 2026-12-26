import { useFleurContext, useStore } from '@fleur/react'
import { ZoomIn } from 'lucide-react'
import { type MouseEvent, useEffect, useRef, type WheelEvent } from 'react'
import { Menu } from '@/components/Menu'
import { Spinner } from '@/components/Spinner'
import { getActiveComp, getCurrentPreviewFrame } from '@/domain/Editor/selectors'
import * as RendererOps from '@/domain/Renderer/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useEventCallback, useObjectState } from '@/utils/hooks'
import { Platform } from '@/utils/platform'
import { frameToTimeCode } from '@/utils/Timecode'
import { VolumeControl } from './VolumeControl'

const SCALE_PERCENTAGES = [50, 100, 150, 200, 250, 300]

const MIDDLE_BUTTON_PRESSED = 4

export const PreviewView = () => {
  const { executeOperation } = useFleurContext()
  const { activeComp, currentPreviewFrame, previewPlaying, framePreviewWaiting, lastRenderState } = useStore(
    (getStore) => ({
      activeComp: getActiveComp(getStore),
      currentPreviewFrame: getCurrentPreviewFrame(getStore),
      previewPlaying: getStore(RendererStore).previewPlaying,
      framePreviewWaiting: getStore(RendererStore).framePreviewWaiting,
      lastRenderState: getStore(RendererStore).getLastRenderState(),
    }),
  )

  const [{ scale, positionX, positionY }, setState] = useObjectState({ scale: 1, positionX: 0, positionY: 0 })
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    executeOperation(RendererOps.setPreviewCanvas, { canvas: canvasRef.current! })
  }, [])

  const handleWheel = useEventCallback((e: WheelEvent) => {
    if (e.altKey && !e.ctrlKey) {
      setState({ scale: Math.max(0.1, Math.min(scale - e.deltaY / 20, 3)) })
    }

    if (!Platform.isMacOS) return

    // Chromium reports a pinch on the trackpad as a wheel with the Ctrl key
    setState(
      e.ctrlKey
        ? { scale: Math.max(0.05, scale - e.deltaY * 0.01) }
        : { positionX: positionX - e.deltaX, positionY: positionY - e.deltaY },
    )
  })

  const handleMouseMove = useEventCallback((e: MouseEvent) => {
    if (!(e.buttons & MIDDLE_BUTTON_PRESSED)) return

    setState((state) => ({
      positionX: state.positionX + e.movementX / scale,
      positionY: state.positionY + e.movementY / scale,
    }))
  })

  const currentFrame = previewPlaying && lastRenderState ? lastRenderState.currentFrame : currentPreviewFrame

  return (
    <div className="relative flex h-full flex-col" tabIndex={-1}>
      <div className="absolute top-0 z-1 flex h-7 w-full items-center border-b border-border-dim bg-background/70 px-2 text-xs">
        {activeComp?.name}
      </div>
      <div
        className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden"
        onWheel={handleWheel}
        onMouseMove={handleMouseMove}
      >
        <canvas
          ref={canvasRef}
          className="block flex-none bg-canvas shadow-md"
          width={activeComp?.width ?? 640}
          height={activeComp?.height ?? 360}
          style={{ transform: `scale(${scale}) translateX(${positionX}px) translateY(${positionY}px)` }}
        />
      </div>
      <div className="absolute bottom-0 z-1 flex h-7 w-full items-center gap-2 border-t border-border-dim bg-background/70 px-2 text-xs">
        <Menu.Root>
          <Menu.Trigger className="flex items-center gap-1 px-1 py-0.5 text-xs">
            <ZoomIn size={14} />
            {Math.round(scale * 100)}%
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner side="top" align="start" sideOffset={4}>
              <Menu.Popup className="min-w-24">
                {SCALE_PERCENTAGES.map((percentage) => (
                  <Menu.Item
                    key={percentage}
                    className="text-xs"
                    onClick={() => setState({ scale: percentage / 100, positionX: 0, positionY: 0 })}
                  >
                    {percentage}%
                  </Menu.Item>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <div className="tabular-nums">
          {activeComp ? frameToTimeCode(currentFrame, activeComp.framerate) : '--:--:--:--'}
        </div>
        {framePreviewWaiting && <Spinner $size="sm" />}
        <div className="ml-auto">
          <VolumeControl />
        </div>
      </div>
    </div>
  )
}
