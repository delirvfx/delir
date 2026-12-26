import type { KeyframeId, LayerId } from '@delirvfx/core2/document'
import { Magnet, Plus, Spline, ZoomIn } from 'lucide-react'
import Mousetrap from 'mousetrap'
import {
  type DragEvent,
  type KeyboardEvent,
  type UIEvent,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { IconButton } from '@/components/IconButton'
import { Menu } from '@/components/Menu'
import { delir } from '@/domain/delir'
import { editorState } from '@/domain/Editor/editorState'
import { copyClips, cutClips, notify, removeSelectedClips } from '@/domain/Editor/operations'
import { addLayersWithFiles, addLayerWithAsset } from '@/domain/Project/operations'
import { useActiveComposition } from '@/hooks/useActiveComposition'
import { useEntity } from '@/hooks/useEntity'
import { useSelectedClipIds } from '@/hooks/useSelectedClipIds'
import { useTranslation } from '@/locales'
import { getDroppedMedia } from '@/utils/droppedFiles'
import { useEventCallback } from '@/utils/hooks'
import { Platform } from '@/utils/platform'
import { GlobalEvent, GlobalEvents } from '../AppView/GlobalEvents'
import { ClipParamList } from '../KeyframeEditor/ClipParamList'
import { CurvePanel, type OpenedEditor } from '../KeyframeEditor/CurvePanel'
import { KeyframeTracks } from '../KeyframeEditor/KeyframeTracks'
import { ClipDragMediator } from './ClipDragMediator'
import { Gradations } from './Gradations'
import { LayerLabelList } from './LayerLabelList'
import { useSnapping } from './useSnapping'

const SELECTABLE_SCALES = [50, 100, 300, 1000]
/** Used while no composition is opened */
const DEFAULT_FRAMERATE = 30

export const Timeline = () => {
  const t = useTranslation()
  const composition = useActiveComposition()
  const selectedClipIds = useSelectedClipIds()
  const activeClip = useEntity('clips', selectedClipIds.length === 1 ? selectedClipIds[0] : null)

  const [scroll, setScroll] = useState({ top: 0, left: 0 })
  const [zoom, setZoom] = useState(1)
  const [cursorHeight, setCursorHeight] = useState(0)
  const [snapEnabled, setSnapEnabled] = useState(true)
  const [paramsOpened, setParamsOpened] = useState(true)
  const [curveOpened, setCurveOpened] = useState(true)
  const [openedEditor, setOpenedEditor] = useState<OpenedEditor | null>(null)
  const [activeKeyframeId, setActiveKeyframeId] = useState<KeyframeId | null>(null)

  const framerate = composition?.framerate ?? DEFAULT_FRAMERATE
  const view = useMemo(() => ({ framerate, scale: zoom }), [framerate, zoom])
  const { snapping, snappedFrame } = useSnapping(snapEnabled)

  const activeEditor = openedEditor && openedEditor.clipId === activeClip?.id ? openedEditor : null

  const timelinePaneRef = useRef<HTMLDivElement | null>(null)
  const timelineContainerRef = useRef<HTMLDivElement | null>(null)
  const labelContainerRef = useRef<HTMLDivElement | null>(null)
  const curvePanelRef = useRef<HTMLDivElement | null>(null)

  const handleGlobalCopy = useEventCallback(() => copyClips())

  const handleGlobalCut = useEventCallback(() => cutClips())

  const registerClipboardHandlers = useEventCallback(() => {
    GlobalEvents.on(GlobalEvent.copyViaApplicationMenu, handleGlobalCopy)
    GlobalEvents.on(GlobalEvent.cutViaApplicationMenu, handleGlobalCut)
  })

  const handleShortcutDelete = useEventCallback((e: globalThis.KeyboardEvent) => {
    // Keyframes handle the key by themselves
    if ((e.target as HTMLElement).closest('[data-keyframe-tracks]')) return
    removeSelectedClips()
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

  const handleAddLayer = useEventCallback(() => {
    if (composition) delir.commands.layers.add({ compositionId: composition.id })
  })

  const handleKeydownTimeline = useEventCallback((e: KeyboardEvent<HTMLDivElement>) => {
    // Context menus are activated by space key, their events reach here through portals
    if (!e.currentTarget.contains(e.target as Node)) return
    // Prevent scrolling by space key
    if (e.key === ' ') e.preventDefault()
  })

  const handleDropAsset = useEventCallback(({ dataTransfer }: DragEvent<HTMLDivElement>) => {
    const { dragEntity } = editorState
    const files = getDroppedMedia(dataTransfer)
    if (!dragEntity && files.length === 0) return

    if (!composition) {
      notify({
        message: t('timeline.errors.compositionNotSelected'),
        title: 'Woops',
        level: 'info',
        timeout: 4000,
      })
      return
    }

    if (dragEntity) addLayerWithAsset({ compositionId: composition.id, assetId: dragEntity.assetId })
    else void addLayersWithFiles(composition.id, files)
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

  const isExpanded = (layerId: LayerId) => paramsOpened && layerId === activeClip?.layerId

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
            {composition && (
              <LayerLabelList
                compositionId={composition.id}
                openableLayerId={activeClip?.layerId ?? null}
                opened={paramsOpened}
                renderBelowLayer={(layerId) =>
                  isExpanded(layerId) && <ClipParamList clipId={activeClip!.id} onOpenEditor={setOpenedEditor} />
                }
                onToggle={toggleParams}
              />
            )}
          </div>
        </div>

        <div ref={timelinePaneRef} className="flex min-w-0 flex-1 flex-col">
          <Gradations
            durationFrames={composition?.durationFrames ?? null}
            cursorHeight={cursorHeight}
            view={view}
            scrollLeft={scroll.left}
          />

          <div
            ref={timelineContainerRef}
            data-timeline-scroll
            className="min-h-0 flex-1 overflow-auto [scrollbar-width:thin]"
            onScroll={handleScrollTimeline}
          >
            {composition && (
              <div
                className="relative min-h-full min-w-full"
                // Leave a margin of 2 seconds after the end of the composition
                style={{ width: delir.timeline.framesToPixels(view, composition.durationFrames + framerate * 2) }}
                onKeyDown={handleKeydownTimeline}
              >
                <ClipDragMediator
                  compositionId={composition.id}
                  view={view}
                  snapping={snapping}
                  renderBelowLayer={(layerId) =>
                    isExpanded(layerId) && (
                      <KeyframeTracks
                        clipId={activeClip!.id}
                        view={view}
                        snapping={snapping}
                        activeKeyframeId={activeKeyframeId}
                        onSelectKeyframe={setActiveKeyframeId}
                      />
                    )
                  }
                />
                <div
                  className="pointer-events-none absolute inset-y-0 right-0 z-2 border-l border-timeline-end/60 bg-background-dark/70"
                  style={{ left: delir.timeline.framesToPixels(view, composition.durationFrames) }}
                />
                {snappedFrame != null && (
                  <div
                    className="pointer-events-none absolute inset-y-0 z-3 border-l border-dashed border-warn"
                    style={{ left: delir.timeline.framesToPixels(view, snappedFrame) }}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Leaves room for the ruler and a few layers in low windows */}
      <div ref={curvePanelRef} className="flex max-h-[calc(100%-6rem)] flex-none flex-col">
        {activeClip && (curveOpened || activeEditor) && (
          <CurvePanel
            clipId={activeClip.id}
            view={view}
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
