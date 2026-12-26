import * as Delir from '@delirvfx/core'
import { useFleurContext, useStore } from '@fleur/react'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { IconButton } from '@/components/IconButton'
import { Resizable } from '@/components/Resizable'
import EditorStore from '@/domain/Editor/EditorStore'
import { getCurrentPreviewFrame } from '@/domain/Editor/selectors'
import * as ProjectOps from '@/domain/Project/operations'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import type { SpreadType } from '@/utils/Spread'
import type { TimelineScale } from '../Timeline/timelineScale'
import type { Snapping } from '../Timeline/useSnapping'
import { CodeEditor, type EditorResult } from './CodeEditor'
import { EasingPresets } from './EasingPresets'
import { KeyframeGraph } from './KeyframeGraph'
import { findParam, isInterpolated, sortKeyframes } from './params'
import { useKeyframeOperations } from './useKeyframeOperations'

export interface OpenedEditor {
  type: 'expression' | 'scriptParam'
  /** The editor doesn't follow when another clip is selected */
  clipId: string
}

/** Curve of the selected parameter, or the code editor while it is open */
export const CurvePanel = ({
  clip,
  scale,
  scrollLeft,
  snapping,
  activeKeyframeId,
  openedEditor,
  onSelectKeyframe,
  onWheelGraph,
  onCloseEditor,
  onClose,
}: {
  clip: SpreadType<Delir.Entity.Clip>
  scale: TimelineScale
  scrollLeft: number
  snapping: Snapping
  activeKeyframeId: string | null
  openedEditor: OpenedEditor | null
  onSelectKeyframe: (keyframeId: string | null) => void
  onWheelGraph: (e: WheelEvent) => void
  onCloseEditor: () => void
  onClose: () => void
}) => {
  const t = useTranslation()
  const { executeOperation, getStore } = useFleurContext()
  const { activeParam, currentPreviewFrame } = useStore((getStore) => ({
    activeParam: getStore(EditorStore).getActiveParam(),
    currentPreviewFrame: getCurrentPreviewFrame(getStore),
  }))
  const { saveKeyframe, modifyKeyframes } = useKeyframeOperations(clip.id)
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

  const handleCloseScriptParamEditor = useEventCallback(({ target, code }: EditorResult) => {
    saveKeyframe(target, 0, { value: new Delir.Values.Expression('javascript', code!) })
    onCloseEditor()
  })

  const handleCloseExpressionEditor = useEventCallback(({ target, code }: EditorResult) => {
    const { paramName } = target
    const expr = { language: 'typescript', code: code! }

    if (target.type === 'clip') {
      executeOperation(ProjectOps.modifyClipExpression, { clipId: clip.id, paramName, expr })
    } else {
      executeOperation(ProjectOps.modifyEffectExpression, {
        clipId: clip.id,
        effectId: target.entityId,
        paramName,
        expr,
      })
    }
    onCloseEditor()
  })

  const param = findParam(getStore, clip, activeParam)
  const keyframes = param ? sortKeyframes(param.owner.keyframes[param.target.paramName]) : []

  const renderCodeEditor = () => {
    if (!openedEditor || !param) return null
    const { target, owner, descriptor } = param

    if (openedEditor.type === 'expression') {
      return (
        <CodeEditor
          title={`Expression: ${descriptor.label}`}
          target={target}
          language="javascript"
          librarySet="expressionEditor"
          code={owner.expressions[target.paramName]?.code ?? ''}
          onClose={handleCloseExpressionEditor}
        />
      )
    }

    if (descriptor.type !== 'CODE') return null

    const value = Delir.KeyframeCalcurator.calcKeyframeAt(
      currentPreviewFrame,
      clip.placedFrame,
      descriptor,
      keyframes,
    ) as Delir.Values.Expression

    return (
      <CodeEditor
        title={`Code: ${descriptor.label}`}
        target={target}
        language={value.language}
        librarySet="scriptEditor"
        code={value.code}
        onClose={handleCloseScriptParamEditor}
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

    return (
      <EasingPresets
        keyframes={keyframes}
        activeKeyframeId={activeKeyframeId}
        onModify={(patches) => modifyKeyframes(param.target, patches)}
      />
    )
  }

  return (
    <Resizable
      // Code needs more room than the graph
      key={openedEditor ? 'editor' : 'graph'}
      dir="top"
      defaultSize={openedEditor ? 320 : 184}
      minSize={120}
      className="flex border-t border-border"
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
            clip={clip}
            param={param}
            keyframes={keyframes}
            width={graphSize.width}
            height={graphSize.height}
            scale={scale}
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
