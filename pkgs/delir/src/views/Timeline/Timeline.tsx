import { useFleurContext, useStore } from '@fleur/react'
import { Magnet, Plus, Spline, ZoomIn } from 'lucide-react'
import Mousetrap from 'mousetrap'
import type * as Delir from '@delirvfx/core'
import { type KeyboardEvent, type UIEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { IconButton } from '@/components/IconButton'
import { Menu } from '@/components/Menu'
import EditorStore from '@/domain/Editor/EditorStore'
import * as EditorOps from '@/domain/Editor/operations'
import { getSelectedClipIds, getSelectedClips } from '@/domain/Editor/selectors'
import * as ProjectOps from '@/domain/Project/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { Platform } from '@/utils/platform'
import { GlobalEvent, GlobalEvents } from '../AppView/GlobalEvents'
import { ClipParamList } from '../KeyframeEditor/ClipParamList'
import { CurvePanel, type OpenedEditor } from '../KeyframeEditor/CurvePanel'
import { KeyframeTracks } from '../KeyframeEditor/KeyframeTracks'
import { ClipDragMediator } from './ClipDragMediator'
import { Gradations } from './Gradations'
import { LayerLabelList } from './LayerLabelList'
import { createTimelineScale } from './timelineScale'
import { useSnapping } from './useSnapping'

const SELECTABLE_SCALES = [50, 100, 300, 1000]

export const Timeline = () => {
  const t = useTranslation()
  const { executeOperation, getStore } = useFleurContext()
  const { activeComp, activeClips, currentPointFrame, previewPlaying } = useStore((getStore) => ({
    activeComp: getStore(EditorStore).activeComp,
    activeClips: getSelectedClips(getStore),
    currentPointFrame: getStore(EditorStore).currentPointFrame,
    previewPlaying: getStore(RendererStore).previewPlaying,
  }))

  const [scroll, setScroll] = useState({ top: 0, left: 0 })
  const [zoom, setZoom] = useState(1)
  const [cursorHeight, setCursorHeight] = useState(0)
  const [snapEnabled, setSnapEnabled] = useState(true)
  const [paramsOpened, setParamsOpened] = useState(true)
  const [curveOpened, setCurveOpened] = useState(true)
  const [openedEditor, setOpenedEditor] = useState<OpenedEditor | null>(null)
  const [activeKeyframeId, setActiveKeyframeId] = useState<string | null>(null)

  const scale = useMemo(
    () => createTimelineScale({ framerate: activeComp?.framerate ?? 30, zoom }),
    [activeComp?.framerate, zoom],
  )
  const { snapping, snappedFrame } = useSnapping({ comp: activeComp, scale, enabled: snapEnabled })

  const activeClip = activeClips.length === 1 ? activeClips[0] : null
  const activeEditor = openedEditor && openedEditor.clipId === activeClip?.id ? openedEditor : null

  const timelinePaneRef = useRef<HTMLDivElement | null>(null)
  const timelineContainerRef = useRef<HTMLDivElement | null>(null)
  const labelContainerRef = useRef<HTMLDivElement | null>(null)
  const curvePanelRef = useRef<HTMLDivElement | null>(null)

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

  const handleShortcutDelete = useEventCallback((e: globalThis.KeyboardEvent) => {
    // Keyframes handle the key by themselves
    if ((e.target as HTMLElement).closest('[data-keyframe-tracks]')) return
    executeOperation(ProjectOps.removeClips, { clipIds: getSelectedClipIds(getStore) })
  })

  const handleScrollLayerLabel = useEventCallback(({ currentTarget }: UIEvent<HTMLDivElement>) => {
    setScroll((scroll) => ({ ...scroll, top: currentTarget.scrollTop }))
  })

  const handleScrollTimeline = useEventCallback(({ currentTarget }: UIEvent<HTMLDivElement>) => {
    setScroll({ top: currentTarget.scrollTop, left: currentTarget.scrollLeft })
  })

  const handleWheelTimeline = useEventCallback((e: WheelEvent) => {
    if (Platform.isMacOS && e.ctrlKey) {
      e.preventDefault()
      setZoom(Math.max(zoom - e.deltaY * 0.1, 0.1))
      return
    }

    if (e.altKey) setZoom(Math.max(zoom + e.deltaY * 0.05, 0.1))
  })

  const handleWheelGraph = useEventCallback((e: WheelEvent) => {
    handleWheelTimeline(e)
    if (!e.ctrlKey && !e.altKey) timelineContainerRef.current!.scrollLeft += e.deltaX
  })

  const toggleParams = useEventCallback(() => setParamsOpened((opened) => !opened))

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
        message: t('timeline.errors.compositionNotSelected'),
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
    const curvePanel = curvePanelRef.current!

    const mousetrap = new Mousetrap(timelineContainer)
    mousetrap.bind('del', handleShortcutDelete)

    timelineContainer.addEventListener('focusin', registerClipboardHandlers)
    timelineContainer.addEventListener('focusout', registerClipboardHandlers)
    // React registers wheel listeners as passive, there `preventDefault` has no effect
    timelinePane.addEventListener('wheel', handleWheelTimeline, { passive: false })

    const resizeObserver = new ResizeObserver(() => {
      setCursorHeight(timelineContainer.offsetHeight + curvePanel.offsetHeight)
    })
    resizeObserver.observe(timelineContainer)
    resizeObserver.observe(curvePanel)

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

  // Bring the rows opened by a selection into view, keeping the clip itself visible
  useLayoutEffect(() => {
    const container = timelineContainerRef.current!
    const tracks = container.querySelector('[data-keyframe-tracks]')
    if (!tracks) return

    const view = container.getBoundingClientRect()
    const hiddenHeight = tracks.getBoundingClientRect().bottom - view.bottom
    const spaceAboveLayer = tracks.previousElementSibling!.getBoundingClientRect().top - view.top
    if (hiddenHeight > 0) container.scrollTop += Math.max(0, Math.min(hiddenHeight, spaceAboveLayer))
  }, [activeClip?.id, paramsOpened, curveOpened])

  const isExpanded = (layer: Delir.Entity.Layer) =>
    paramsOpened && layer.clips.some((clip) => clip.id === activeClip?.id)

  return (
    <div className="flex h-full min-h-0 w-full flex-col text-xs" tabIndex={-1}>
      <div className="flex min-h-0 flex-1" onDrop={handleDropAsset}>
        <div className="flex w-70 flex-none flex-col border-r border-border">
          <div className="flex h-[30px] w-full flex-none items-center gap-1 border-b border-foreground/40 px-1">
            <span>{t('timeline.layers')}</span>
            <IconButton $variant="ghost" $size="xs" className="mr-auto" aria-label="Add layer" onClick={handleAddLayer}>
              <Plus size={12} />
            </IconButton>
            <IconButton
              $variant="ghost"
              $size="xs"
              $pressed={snapEnabled}
              aria-label={t('timeline.snapping')}
              title={t('timeline.snapping')}
              onClick={() => setSnapEnabled(!snapEnabled)}
            >
              <Magnet size={12} />
            </IconButton>
            <IconButton
              $variant="ghost"
              $size="xs"
              $pressed={curveOpened}
              aria-label={t('timeline.curve')}
              title={t('timeline.curve')}
              onClick={() => setCurveOpened(!curveOpened)}
            >
              <Spline size={12} />
            </IconButton>
            <Menu.Root>
              <Menu.Trigger className="flex items-center gap-1 px-1 py-0.5 text-xs">
                <ZoomIn size={12} />
                {Math.round(zoom * 100)}%
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner className="z-50" sideOffset={4}>
                  <Menu.Popup>
                    {SELECTABLE_SCALES.map((percentage) => (
                      <Menu.Item key={percentage} onClick={() => setZoom(percentage / 100)}>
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
                openableLayerId={
                  activeComp.layers.find((layer) => layer.clips.some((clip) => clip.id === activeClip?.id))?.id ?? null
                }
                opened={paramsOpened}
                renderBelowLayer={(layer) =>
                  isExpanded(layer) && <ClipParamList clip={activeClip!} onOpenEditor={setOpenedEditor} />
                }
                onToggle={toggleParams}
                onLayerSort={handleSortLayer}
                onLayerSelect={handleSelectLayer}
                onLayerRemove={handleRemoveLayer}
              />
            )}
          </div>
        </div>

        <div ref={timelinePaneRef} className="flex min-w-0 flex-1 flex-col">
          <Gradations
            previewPlaying={previewPlaying}
            currentFrame={currentPointFrame}
            cursorHeight={cursorHeight}
            scale={scale}
            scrollLeft={scroll.left}
            onSeeked={handleSeek}
          />

          <div
            ref={timelineContainerRef}
            className="min-h-0 flex-1 overflow-auto [scrollbar-width:thin]"
            onScroll={handleScrollTimeline}
          >
            {activeComp && (
              <div
                className="relative min-h-full min-w-full"
                // Leave a margin of 2 seconds after the end of the composition
                style={{ width: scale.framesToPx(activeComp.durationFrames + activeComp.framerate * 2) }}
                onKeyDown={handleKeydownTimeline}
              >
                <ClipDragMediator
                  comp={activeComp}
                  scale={scale}
                  snapping={snapping}
                  renderBelowLayer={(layer) =>
                    isExpanded(layer) && (
                      <KeyframeTracks
                        clip={activeClip!}
                        layerId={layer.id}
                        scale={scale}
                        snapping={snapping}
                        activeKeyframeId={activeKeyframeId}
                        onSelectKeyframe={setActiveKeyframeId}
                      />
                    )
                  }
                />
                <div
                  className="pointer-events-none absolute inset-y-0 right-0 z-2 border-l border-timeline-end/60 bg-background-dark/70"
                  style={{ left: scale.framesToPx(activeComp.durationFrames) }}
                />
                {snappedFrame != null && (
                  <div
                    className="pointer-events-none absolute inset-y-0 z-3 border-l border-dashed border-warn"
                    style={{ left: scale.framesToPx(snappedFrame) }}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div ref={curvePanelRef} className="flex-none">
        {activeClip && (curveOpened || activeEditor) && (
          <CurvePanel
            clip={activeClip}
            scale={scale}
            scrollLeft={scroll.left}
            snapping={snapping}
            activeKeyframeId={activeKeyframeId}
            openedEditor={activeEditor}
            onSelectKeyframe={setActiveKeyframeId}
            onWheelGraph={handleWheelGraph}
            onCloseEditor={() => setOpenedEditor(null)}
            onClose={() => {
              setOpenedEditor(null)
              setCurveOpened(false)
            }}
          />
        )}
      </div>
    </div>
  )
}
