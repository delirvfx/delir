import { useFleurContext, useStore } from '@fleur/react'
import { Plus, ZoomIn } from 'lucide-react'
import Mousetrap from 'mousetrap'
import { type KeyboardEvent, type UIEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { IconButton } from '@/components/IconButton'
import { Menu } from '@/components/Menu'
import EditorStore from '@/domain/Editor/EditorStore'
import * as EditorOps from '@/domain/Editor/operations'
import { getSelectedClipIds, getSelectedClips } from '@/domain/Editor/selectors'
import * as ProjectOps from '@/domain/Project/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useEventCallback } from '@/utils/hooks'
import { Platform } from '@/utils/platform'
import TimePixelConversion from '@/utils/TimePixelConversion'
import { GlobalEvent, GlobalEvents } from '../AppView/GlobalEvents'
import { KeyframeEditor } from '../KeyframeEditor/KeyframeEditor'
import { ClipDragMediator } from './ClipDragMediator'
import { PX_PER_SEC } from './constants'
import { Gradations } from './Gradations'
import { LayerLabelList } from './LayerLabelList'
import t from './Timeline.i18n'

const SELECTABLE_SCALES = [50, 100, 300, 1000]

export const Timeline = () => {
  const { executeOperation, getStore } = useFleurContext()
  const { activeComp, activeClips, currentPointFrame, previewPlaying } = useStore((getStore) => ({
    activeComp: getStore(EditorStore).activeComp,
    activeClips: getSelectedClips(getStore),
    currentPointFrame: getStore(EditorStore).currentPointFrame,
    previewPlaying: getStore(RendererStore).previewPlaying,
  }))

  const [scroll, setScroll] = useState({ top: 0, left: 0 })
  const [scale, setScale] = useState(1)
  const [cursorHeight, setCursorHeight] = useState(0)

  const timelinePaneRef = useRef<HTMLDivElement | null>(null)
  const timelineContainerRef = useRef<HTMLDivElement | null>(null)
  const labelContainerRef = useRef<HTMLDivElement | null>(null)
  const keyframeViewRef = useRef<HTMLDivElement | null>(null)

  const handleGlobalCopy = useEventCallback(() => {
    executeOperation(EditorOps.copyClips)
  })

  const handleGlobalCut = useEventCallback(() => {
    executeOperation(EditorOps.cutClips)
  })

  const registerClipboardHandlers = useEventCallback(() => {
    GlobalEvents.on(GlobalEvent.copyViaApplicationMenu, handleGlobalCopy)
    GlobalEvents.on(GlobalEvent.cutViaApplicationMenu, handleGlobalCut)
  })

  const handleShortcutDelete = useEventCallback(() => {
    executeOperation(ProjectOps.removeClips, { clipIds: getSelectedClipIds(getStore) })
  })

  const handleScrollLayerLabel = useEventCallback(({ currentTarget }: UIEvent<HTMLDivElement>) => {
    setScroll((scroll) => ({ ...scroll, top: currentTarget.scrollTop }))
  })

  const handleScrollTimeline = useEventCallback(({ currentTarget }: UIEvent<HTMLDivElement>) => {
    setScroll({ top: currentTarget.scrollTop, left: currentTarget.scrollLeft })
  })

  const handleScrollKeyframeEditor = useEventCallback((dx: number) => {
    const container = timelineContainerRef.current!
    container.scrollLeft += dx
    // Read back scrollLeft normalized by DOM
    setScroll((scroll) => ({ ...scroll, left: container.scrollLeft }))
  })

  const handleWheelTimeline = useEventCallback((e: WheelEvent) => {
    if (Platform.isMacOS && e.ctrlKey) {
      e.preventDefault()
      setScale(Math.max(scale - e.deltaY * 0.1, 0.1))
      return
    }

    if (e.altKey) setScale(Math.max(scale + e.deltaY * 0.05, 0.1))
  })

  const handleSelectLayer = useEventCallback((layerId: string) => {
    executeOperation(EditorOps.changeActiveLayer, layerId)
  })

  const handleSortLayer = useEventCallback((layerId: string, newIndex: number) => {
    executeOperation(ProjectOps.moveLayerOrder, { layerId, newIndex })
  })

  const handleAddLayer = useEventCallback(() => {
    if (!activeComp) return
    executeOperation(ProjectOps.addLayer, { targetCompositionId: activeComp.id })
  })

  const handleRemoveLayer = useEventCallback((layerId: string) => {
    executeOperation(ProjectOps.removeLayer, { layerId })
  })

  const handleKeydownTimeline = useEventCallback((e: KeyboardEvent<HTMLDivElement>) => {
    // Context menus are activated by space key, their events reach here through portals
    if (!e.currentTarget.contains(e.target as Node)) return
    // Prevent scrolling by space key
    if (e.key === ' ') e.preventDefault()
  })

  const handleDropAsset = useEventCallback(() => {
    if (!activeComp) {
      executeOperation(EditorOps.notify, {
        message: t(t.k.errors.compositionNotSelected),
        title: 'Woops',
        level: 'info',
        timeout: 4000,
      })
      return
    }

    const { dragEntity } = getStore(EditorStore)
    if (dragEntity?.type !== 'asset') return

    executeOperation(ProjectOps.addLayerWithAsset, {
      targetComposition: activeComp,
      asset: dragEntity.asset,
    })
  })

  const handleSeek = useEventCallback((frame: number) => {
    executeOperation(EditorOps.seekPreviewFrame, { frame })
  })

  useEffect(() => {
    const timelinePane = timelinePaneRef.current!
    const timelineContainer = timelineContainerRef.current!
    const keyframeView = keyframeViewRef.current!

    const mousetrap = new Mousetrap(timelineContainer)
    mousetrap.bind('del', handleShortcutDelete)

    timelineContainer.addEventListener('focusin', registerClipboardHandlers)
    timelineContainer.addEventListener('focusout', registerClipboardHandlers)
    // React registers wheel listeners as passive, there `preventDefault` has no effect
    timelinePane.addEventListener('wheel', handleWheelTimeline, { passive: false })

    const resizeObserver = new ResizeObserver(() => {
      setCursorHeight(timelineContainer.offsetHeight + keyframeView.offsetHeight + 1)
    })
    resizeObserver.observe(timelineContainer)
    resizeObserver.observe(keyframeView)

    return () => {
      mousetrap.reset()
      resizeObserver.disconnect()
      timelineContainer.removeEventListener('focusin', registerClipboardHandlers)
      timelineContainer.removeEventListener('focusout', registerClipboardHandlers)
      timelinePane.removeEventListener('wheel', handleWheelTimeline)
      GlobalEvents.off(GlobalEvent.copyViaApplicationMenu, handleGlobalCopy)
      GlobalEvents.off(GlobalEvent.cutViaApplicationMenu, handleGlobalCut)
    }
  }, [handleShortcutDelete, handleGlobalCopy, handleGlobalCut, handleWheelTimeline, registerClipboardHandlers])

  useLayoutEffect(() => {
    labelContainerRef.current!.scrollTop = scroll.top
    timelineContainerRef.current!.scrollTop = scroll.top
  }, [scroll.top])

  const durationFrames = activeComp?.durationFrames
  const framerate = activeComp?.framerate

  const measures = useMemo(
    () =>
      durationFrames && framerate
        ? TimePixelConversion.buildMeasures({
            durationFrames,
            pxPerSec: PX_PER_SEC,
            framerate,
            scale,
            placeIntervalWidth: 20,
            maxMeasures: durationFrames,
          })
        : [],
    [scale, durationFrames, framerate],
  )

  return (
    <div className="flex h-full min-h-0 w-full flex-col text-xs" tabIndex={-1}>
      <div className="flex min-h-0 flex-1" onDrop={handleDropAsset}>
        <div className="flex w-70 flex-none flex-col border-r border-border">
          <div className="flex h-[30px] w-full flex-none items-center gap-1 border-b border-foreground/40 px-1">
            <span>{t(t.k.layers)}</span>
            <IconButton $variant="ghost" $size="xs" className="mr-auto" aria-label="Add layer" onClick={handleAddLayer}>
              <Plus size={12} />
            </IconButton>
            <Menu.Root>
              <Menu.Trigger className="flex items-center gap-1 px-1 py-0.5 text-xs">
                <ZoomIn size={12} />
                {(scale * 100) | 0}%
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner className="z-50" sideOffset={4}>
                  <Menu.Popup>
                    {SELECTABLE_SCALES.map((percentage) => (
                      <Menu.Item key={percentage} onClick={() => setScale(percentage / 100)}>
                        {percentage}%
                      </Menu.Item>
                    ))}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          </div>

          <div
            ref={labelContainerRef}
            className="min-h-0 flex-1 overflow-auto pb-5 [scrollbar-width:thin]"
            onScroll={handleScrollLayerLabel}
          >
            {activeComp && (
              <LayerLabelList
                layers={activeComp.layers}
                onLayerSort={handleSortLayer}
                onLayerSelect={handleSelectLayer}
                onLayerRemove={handleRemoveLayer}
              />
            )}
          </div>
        </div>

        <div ref={timelinePaneRef} className="flex min-w-0 flex-1 flex-col">
          <Gradations
            measures={measures}
            previewPlaying={previewPlaying}
            currentFrame={currentPointFrame}
            cursorHeight={cursorHeight}
            scale={scale}
            pxPerSec={PX_PER_SEC}
            scrollLeft={scroll.left}
            onSeeked={handleSeek}
          />

          <div
            ref={timelineContainerRef}
            className="min-h-0 flex-1 overflow-auto [scrollbar-width:thin]"
            onScroll={handleScrollTimeline}
          >
            <div className="flex h-full" onKeyDown={handleKeydownTimeline}>
              {activeComp && (
                <ClipDragMediator
                  comp={activeComp}
                  scale={scale}
                  scrollWidth={TimePixelConversion.framesToPixel({
                    pxPerSec: PX_PER_SEC,
                    // Leave a margin of 2 seconds after the end of the composition
                    durationFrames: activeComp.durationFrames + activeComp.framerate * 2,
                    framerate: activeComp.framerate,
                    scale,
                  })}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <div ref={keyframeViewRef} className="min-h-0 flex-1 border-t border-border">
        <KeyframeEditor
          activeClip={activeClips.length === 1 ? activeClips[0] : null}
          pxPerSec={PX_PER_SEC}
          scale={scale}
          scrollLeft={scroll.left}
          measures={measures}
          onScroll={handleScrollKeyframeEditor}
          onScaled={setScale}
        />
      </div>
    </div>
  )
}
