import { Plus, ZoomIn } from 'lucide-react'
import Mousetrap from 'mousetrap'
import { type KeyboardEvent, type UIEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { IconButton } from '@/components/IconButton'
import { Menu } from '@/components/Menu'
import { delir } from '@/domain/delir'
import { editorState } from '@/domain/Editor/editorState'
import { copyClips, cutClips, notify, removeSelectedClips } from '@/domain/Editor/operations'
import { addLayerWithAsset } from '@/domain/Project/operations'
import { useActiveComposition } from '@/hooks/useActiveComposition'
import { useSelectedClipIds } from '@/hooks/useSelectedClipIds'
import { useEventCallback } from '@/utils/hooks'
import { Platform } from '@/utils/platform'
import { GlobalEvent, GlobalEvents } from '../AppView/GlobalEvents'
import { KeyframeEditor } from '../KeyframeEditor/KeyframeEditor'
import { ClipDragMediator } from './ClipDragMediator'
import { Gradations } from './Gradations'
import { LayerLabelList } from './LayerLabelList'
import t from './Timeline.i18n'

const SELECTABLE_SCALES = [50, 100, 300, 1000]
const MARK_INTERVAL = 20
/** Used while no composition is opened */
const DEFAULT_FRAMERATE = 30

export const Timeline = () => {
  const composition = useActiveComposition()
  const selectedClipIds = useSelectedClipIds()

  const [scroll, setScroll] = useState({ top: 0, left: 0 })
  const [scale, setScale] = useState(1)
  const [cursorHeight, setCursorHeight] = useState(0)

  const timelinePaneRef = useRef<HTMLDivElement | null>(null)
  const timelineContainerRef = useRef<HTMLDivElement | null>(null)
  const labelContainerRef = useRef<HTMLDivElement | null>(null)
  const keyframeViewRef = useRef<HTMLDivElement | null>(null)

  const handleGlobalCopy = useEventCallback(() => copyClips())

  const handleGlobalCut = useEventCallback(() => cutClips())

  const registerClipboardHandlers = useEventCallback(() => {
    GlobalEvents.on(GlobalEvent.copyViaApplicationMenu, handleGlobalCopy)
    GlobalEvents.on(GlobalEvent.cutViaApplicationMenu, handleGlobalCut)
  })

  const handleShortcutDelete = useEventCallback(() => removeSelectedClips())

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

  const handleAddLayer = useEventCallback(() => {
    if (composition) delir.commands.layers.add({ compositionId: composition.id })
  })

  const handleKeydownTimeline = useEventCallback((e: KeyboardEvent<HTMLDivElement>) => {
    // Context menus are activated by space key, their events reach here through portals
    if (!e.currentTarget.contains(e.target as Node)) return
    // Prevent scrolling by space key
    if (e.key === ' ') e.preventDefault()
  })

  const handleDropAsset = useEventCallback(() => {
    if (!composition) {
      notify({
        message: t(t.k.errors.compositionNotSelected),
        title: 'Woops',
        level: 'info',
        timeout: 4000,
      })
      return
    }

    const { dragEntity } = editorState
    if (dragEntity?.type !== 'asset') return

    addLayerWithAsset({ compositionId: composition.id, assetId: dragEntity.assetId })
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

  const durationFrames = composition?.durationFrames ?? 0
  const framerate = composition?.framerate ?? DEFAULT_FRAMERATE

  const view = useMemo(() => ({ framerate, scale }), [framerate, scale])
  const marks = useMemo(
    () => (durationFrames > 0 ? delir.timeline.createMarks(view, durationFrames, MARK_INTERVAL) : []),
    [view, durationFrames],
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
            {composition && <LayerLabelList compositionId={composition.id} />}
          </div>
        </div>

        <div ref={timelinePaneRef} className="flex min-w-0 flex-1 flex-col">
          <Gradations
            marks={marks}
            durationFrames={durationFrames}
            cursorHeight={cursorHeight}
            scrollLeft={scroll.left}
            view={view}
          />

          <div
            ref={timelineContainerRef}
            className="min-h-0 flex-1 overflow-auto [scrollbar-width:thin]"
            onScroll={handleScrollTimeline}
          >
            <div className="flex h-full" onKeyDown={handleKeydownTimeline}>
              {composition && (
                <ClipDragMediator
                  compositionId={composition.id}
                  view={view}
                  // Leave a margin of 2 seconds after the end of the composition
                  scrollWidth={delir.timeline.framesToPixels(view, durationFrames + framerate * 2)}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <div ref={keyframeViewRef} className="min-h-0 flex-1 border-t border-border">
        <KeyframeEditor
          clipId={selectedClipIds.length === 1 ? selectedClipIds[0] : null}
          view={view}
          marks={marks}
          scrollLeft={scroll.left}
          onScroll={handleScrollKeyframeEditor}
          onScaled={setScale}
        />
      </div>
    </div>
  )
}
