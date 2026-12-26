import type { ClipId, KeyframeId, Script } from '@delirvfx/core2/document'
import type { TimelineView } from '@delirvfx/core2/geometry'
import { calcValueAt } from '@delirvfx/core2/keyframe'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { IconButton } from '@/components/IconButton'
import { Resizable } from '@/components/Resizable'
import { delir } from '@/domain/delir'
import { setKeyframe } from '@/domain/Project/operations'
import { useActiveParam } from '@/hooks/useActiveParam'
import { useEntity } from '@/hooks/useEntity'
import { useTrack } from '@/hooks/useTrack'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import type { Snapping } from '../Timeline/useSnapping'
import { CodeEditor } from './CodeEditor'
import { EasingPresets } from './EasingPresets'
import { KeyframeGraph } from './KeyframeGraph'
import { findParam, isInterpolated } from './params'

export interface OpenedEditor {
  type: 'expression' | 'scriptParam'
  /** The editor doesn't follow when another clip is selected */
  clipId: ClipId
}

/** Curve of the selected parameter, or the code editor while it is open */
export const CurvePanel = ({
  clipId,
  view,
  scrollLeft,
  snapping,
  activeKeyframeId,
  openedEditor,
  onSelectKeyframe,
  onWheelGraph,
  onCloseEditor,
  onClose,
}: {
  clipId: ClipId
  view: TimelineView
  scrollLeft: number
  snapping: Snapping
  activeKeyframeId: KeyframeId | null
  openedEditor: OpenedEditor | null
  onSelectKeyframe: (keyframeId: KeyframeId | null) => void
  onWheelGraph: (e: WheelEvent) => void
  onCloseEditor: () => void
  onClose: () => void
}) => {
  const t = useTranslation()
  const activeParam = useActiveParam()
  const param = findParam(activeParam)
  const owner = useEntity<'clips' | 'effects'>(
    activeParam?.type === 'effect' ? 'effects' : 'clips',
    activeParam?.entityId ?? null,
  )
  const keyframes = useTrack(activeParam?.entityId ?? '', activeParam?.paramName ?? '')
  const [graphSize, setGraphSize] = useState({ width: 0, height: 0 })
  const graphContainerRef = useRef<HTMLDivElement | null>(null)

  const handleWheel = useEventCallback(onWheelGraph)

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

  const renderCodeEditor = () => {
    if (!openedEditor || !param || !owner) return null
    const { target, descriptor } = param
    const { type, entityId, paramName } = target

    if (openedEditor.type === 'expression') {
      return (
        <CodeEditor
          title={`Expression: ${descriptor.label}`}
          target={target}
          language="javascript"
          librarySet="expressionEditor"
          typeDefinition={delir.createExpressionTypeDefinition(clipId, descriptor)}
          code={owner.expressions[paramName]?.code ?? ''}
          onClose={(code) => {
            delir.commands.expressions.set(
              type === 'clip' ? 'clips' : 'effects',
              entityId,
              paramName,
              code ? { language: 'typescript', code } : null,
            )
            onCloseEditor()
          }}
        />
      )
    }

    if (descriptor.type !== 'CODE') return null
    const { language, code } = calcValueAt(descriptor, keyframes, 0) as Script

    return (
      <CodeEditor
        title={`Code: ${descriptor.label}`}
        target={target}
        language={language}
        librarySet="scriptEditor"
        typeDefinition={delir.createExpressionTypeDefinition(clipId, null)}
        code={code}
        onClose={(code) => {
          setKeyframe(
            { type, ownerId: entityId, paramName, frameOnClip: 0 },
            { value: { type: 'expression', language, code } },
          )
          onCloseEditor()
        }}
      />
    )
  }

  const renderEasing = () => {
    if (!param) return <p className="text-muted-foreground/60">{t('keyframeEditor.selectParam')}</p>
    if (!param.descriptor.animatable)
      return <p className="text-muted-foreground/60">{t('keyframeEditor.notAnimatable')}</p>
    if (!isInterpolated(param.descriptor)) {
      return <p className="text-muted-foreground/60">{t('keyframeEditor.easing.notInterpolated')}</p>
    }

    return <EasingPresets keyframes={keyframes} activeKeyframeId={activeKeyframeId} />
  }

  return (
    <Resizable
      // Code needs more room than the graph
      key={openedEditor ? 'editor' : 'graph'}
      dir="top"
      defaultSize={openedEditor ? 320 : 184}
      minSize={120}
      className="flex min-h-0 shrink border-t border-border"
    >
      {/* The width is the same as the layer labels, to align the graph with the timeline */}
      <div className="flex w-70 flex-none flex-col gap-1.5 overflow-auto border-r border-border p-2 [scrollbar-width:thin]">
        <div className="flex items-center">
          <span className="type-panel-title min-w-0 flex-1 truncate">
            {param?.descriptor.label ?? t('keyframeEditor.curve')}
          </span>
          <IconButton $variant="ghost" $size="xs" aria-label={t('keyframeEditor.closeCurve')} onClick={onClose}>
            <X size={12} />
          </IconButton>
        </div>
        {renderEasing()}
      </div>
      <div ref={graphContainerRef} className="relative min-w-0 flex-1 overflow-hidden bg-background-dark">
        {renderCodeEditor()}
        {param?.descriptor.animatable && keyframes.length > 0 && (
          <KeyframeGraph
            clipId={clipId}
            param={param}
            keyframes={keyframes}
            width={graphSize.width}
            height={graphSize.height}
            view={view}
            scrollLeft={scrollLeft}
            snapping={snapping}
            activeKeyframeId={activeKeyframeId}
            onSelectKeyframe={onSelectKeyframe}
          />
        )}
      </div>
    </Resizable>
  )
}
