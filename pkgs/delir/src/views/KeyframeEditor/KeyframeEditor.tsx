import {
  type ClipId,
  calcValueAt,
  type EffectId,
  type Script,
  type TimelineMark,
  type TimelineView,
} from '@delirvfx/core2'
import { useEffect, useRef, useState } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import { delir } from '@/domain/delir'
import { getParameters, setKeyframe } from '@/domain/Project/operations'
import { useActiveParam } from '@/hooks/useActiveParam'
import { useEntity } from '@/hooks/useEntity'
import { useEventCallback } from '@/utils/hooks'
import { Platform } from '@/utils/platform'
import { twm } from '@/utils/tailwind'
import { CodeEditor } from './CodeEditor'
import { EffectList } from './EffectList'
import { EffectMenuItems } from './EffectMenuItems'
import { KeyframeGraph } from './KeyframeGraph'
import { type CodeEditorType, ParamRow } from './ParamRow'

export const KeyframeEditor = ({
  clipId,
  view,
  marks,
  scrollLeft,
  onScroll,
  onScaled,
}: {
  /** Clip to edit, which is selected alone */
  clipId: ClipId | null
  view: TimelineView
  marks: readonly TimelineMark[]
  scrollLeft: number
  onScroll: (dx: number, dy: number) => void
  onScaled: (scale: number) => void
}) => {
  const activeClip = useEntity('clips', clipId)
  const activeParam = useActiveParam()
  const activeEffect = useEntity('effects', activeParam?.type === 'effect' ? activeParam.entityId : null)

  const [graphSize, setGraphSize] = useState({ width: 0, height: 0 })
  const [openedEditor, setOpenedEditor] = useState<{ type: CodeEditorType; clipId: ClipId } | null>(null)
  const graphContainerRef = useRef<HTMLDivElement | null>(null)

  const activeOwner = activeParam?.type === 'effect' ? activeEffect : activeClip
  const activeDescriptor =
    activeParam && activeOwner
      ? getParameters(activeParam.type, activeOwner.id).find(({ paramName }) => paramName === activeParam.paramName)
      : null

  const handleWheel = useEventCallback((e: WheelEvent) => {
    if (Platform.isMacOS && e.ctrlKey) {
      e.preventDefault()
      onScaled(Math.max(view.scale - e.deltaY * 0.1, 0.1))
      return
    }

    if (e.altKey) {
      e.preventDefault()
      onScaled(Math.max(view.scale + e.deltaY * 0.05, 0.1))
    }

    onScroll(e.deltaX, e.deltaY)
  })

  useEffect(() => {
    const container = graphContainerRef.current!
    // React registers wheel listeners as passive, there `preventDefault` has no effect
    container.addEventListener('wheel', handleWheel, { passive: false })

    const resizeObserver = new ResizeObserver(([{ contentRect }]) => {
      setGraphSize({ width: contentRect.width, height: contentRect.height })
    })
    resizeObserver.observe(container)

    return () => {
      container.removeEventListener('wheel', handleWheel)
      resizeObserver.disconnect()
    }
  }, [handleWheel])

  const handleOpenEditor = useEventCallback((type: CodeEditorType) => {
    if (activeClip) setOpenedEditor({ type, clipId: activeClip.id })
  })

  const handleRemoveEffect = useEventCallback((effectId: EffectId) => {
    setOpenedEditor(null)
    delir.commands.effects.remove(effectId)
  })

  const renderCodeEditor = () => {
    if (!activeClip || !activeParam || !activeOwner || !activeDescriptor) return null
    // The editor doesn't follow when another clip is selected
    if (openedEditor?.clipId !== activeClip.id) return null

    const { paramName } = activeParam

    if (openedEditor.type === 'expression') {
      return (
        <CodeEditor
          title={`Expression: ${activeDescriptor.label}`}
          target={activeParam}
          language="javascript"
          librarySet="expressionEditor"
          code={activeOwner.expressions[paramName]?.code ?? ''}
          onClose={(code) => {
            const table = activeParam.type === 'clip' ? 'clips' : 'effects'
            delir.commands.expressions.set(
              table,
              activeOwner.id,
              paramName,
              code ? { language: 'typescript', code } : null,
            )
            setOpenedEditor(null)
          }}
        />
      )
    }

    if (activeDescriptor.type !== 'CODE') return null

    const { language, code } = calcValueAt(
      activeDescriptor,
      delir.entities.getTrack(activeOwner.id, paramName),
      0,
    ) as Script

    return (
      <CodeEditor
        title={`Code: ${activeDescriptor.label}`}
        target={activeParam}
        language={language}
        librarySet="scriptEditor"
        code={code}
        onClose={(code) => {
          setKeyframe(
            { type: activeParam.type, ownerId: activeOwner.id, paramName, frameOnClip: 0 },
            { value: { type: 'expression', language, code } },
          )
          setOpenedEditor(null)
        }}
      />
    )
  }

  return (
    <div className="flex h-full min-h-0 w-full">
      {/* The width is the same as the layer labels, to align the graph with the timeline */}
      <div className="w-70 flex-none overflow-auto border-r border-border py-1 [scrollbar-width:thin]">
        {activeClip && (
          <ContextMenu.Root>
            <ContextMenu.Trigger className="min-h-full">
              {getParameters('clip', activeClip.id).map((descriptor) => (
                <ParamRow
                  key={`${activeClip.id}-${descriptor.paramName}`}
                  clipId={activeClip.id}
                  ownerType="clip"
                  ownerId={activeClip.id}
                  descriptor={descriptor}
                  onOpenEditor={handleOpenEditor}
                />
              ))}
              <EffectList clipId={activeClip.id} onOpenEditor={handleOpenEditor} onRemoveEffect={handleRemoveEffect} />
            </ContextMenu.Trigger>
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup>
                  <EffectMenuItems clipId={activeClip.id} />
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>
        )}
      </div>
      <div ref={graphContainerRef} className="relative min-w-0 flex-1" tabIndex={-1}>
        {renderCodeEditor()}
        <div className="pointer-events-none absolute top-0 size-full overflow-hidden">
          <div className="size-full" style={{ transform: `translateX(-${scrollLeft}px)` }}>
            {marks.map(({ frame, left }) => (
              <div
                key={frame}
                className={twm(
                  'absolute h-full border-l border-dashed border-foreground pt-0.5 pl-0.5 text-[8px] opacity-20',
                  frame % 10 === 0 && 'border-solid opacity-50',
                )}
                style={{ left }}
              >
                {frame}
              </div>
            ))}
          </div>
        </div>
        {activeClip && activeOwner && activeDescriptor && (
          <KeyframeGraph
            view={view}
            placedFrame={activeClip.placedFrame}
            ownerId={activeOwner.id}
            descriptor={activeDescriptor}
            width={graphSize.width}
            height={graphSize.height}
            scrollLeft={scrollLeft}
          />
        )}
      </div>
    </div>
  )
}
