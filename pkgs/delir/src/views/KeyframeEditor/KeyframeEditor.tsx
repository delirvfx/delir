import * as Delir from '@delirvfx/core'
import { useFleurContext, useStore } from '@fleur/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import EditorStore from '@/domain/Editor/EditorStore'
import { getActiveComp, getCurrentPreviewFrame } from '@/domain/Editor/selectors'
import type { ParameterTarget } from '@/domain/Editor/types'
import * as ProjectOps from '@/domain/Project/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useEventCallback } from '@/utils/hooks'
import { Platform } from '@/utils/platform'
import type { SpreadType } from '@/utils/Spread'
import type { MeasurePoint } from '@/utils/TimePixelConversion'
import { twm } from '@/utils/tailwind'
import { CodeEditor, type EditorResult } from './CodeEditor'
import { EffectList } from './EffectList'
import { EffectMenuItems } from './EffectMenuItems'
import { KeyframeGraph, type KeyframePatch } from './KeyframeGraph'
import { ParamRow } from './ParamRow'

type Clip = SpreadType<Delir.Entity.Clip>

export const KeyframeEditor = ({
  activeClip,
  scrollLeft,
  scale,
  pxPerSec,
  measures,
  onScroll,
  onScaled,
}: {
  activeClip: Clip | null
  scrollLeft: number
  scale: number
  pxPerSec: number
  measures: MeasurePoint[]
  onScroll: (dx: number, dy: number) => void
  onScaled: (scale: number) => void
}) => {
  const { executeOperation, getStore } = useFleurContext()
  const { activeComp, activeParam, currentPreviewFrame } = useStore((getStore) => ({
    activeComp: getActiveComp(getStore),
    activeParam: getStore(EditorStore).getActiveParam(),
    currentPreviewFrame: getCurrentPreviewFrame(getStore),
  }))

  const [graphSize, setGraphSize] = useState({ width: 0, height: 0 })
  const [openedEditor, setOpenedEditor] = useState<{ type: 'expression' | 'scriptParam'; clipId: string } | null>(null)
  const graphContainerRef = useRef<HTMLDivElement | null>(null)

  const activeEntity =
    activeParam?.type === 'effect'
      ? activeClip?.effects.find((effect) => effect.id === activeParam.entityId)
      : activeClip
  const activeDescriptor =
    activeParam && activeEntity
      ? getDescriptors(activeParam.type, activeEntity).find((desc) => desc.paramName === activeParam.paramName)
      : null

  function getDescriptors(type: ParameterTarget['type'], entity: Clip | SpreadType<Delir.Entity.Effect>) {
    return type === 'clip'
      ? Delir.Engine.Renderers.getInfo((entity as Clip).renderer).parameter.properties
      : (getStore(RendererStore).getPostEffectParametersById((entity as Delir.Entity.Effect).processor) ?? [])
  }

  const handleWheel = useEventCallback((e: WheelEvent) => {
    if (Platform.isMacOS && e.ctrlKey) {
      e.preventDefault()
      onScaled(Math.max(scale - e.deltaY * 0.1, 0.1))
      return
    }

    if (e.altKey) {
      e.preventDefault()
      onScaled(Math.max(scale + e.deltaY * 0.05, 0.1))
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

  const saveKeyframe = useEventCallback((target: ParameterTarget, frameOnClip: number, patch: KeyframePatch) => {
    if (!activeClip) return

    if (target.type === 'clip') {
      executeOperation(ProjectOps.createOrModifyClipKeyframe, {
        clipId: activeClip.id,
        paramName: target.paramName,
        frameOnClip,
        patch,
      })
    } else {
      executeOperation(ProjectOps.createOrModifyEffectKeyframe, {
        clipId: activeClip.id,
        effectId: target.entityId,
        paramName: target.paramName,
        frameOnClip,
        patch,
      })
    }
  })

  const handleChangeParam = useEventCallback((target: ParameterTarget, value: Delir.Entity.KeyframeValueTypes) => {
    if (!activeClip) return
    saveKeyframe(target, currentPreviewFrame - activeClip.placedFrame, { value })
  })

  const handleModifyKeyframe = useEventCallback((frameOnClip: number, patch: KeyframePatch) => {
    if (activeParam) saveKeyframe(activeParam, frameOnClip, patch)
  })

  const handleRemoveKeyframe = useEventCallback((keyframeId: string) => {
    if (!activeClip || !activeParam) return
    const { paramName } = activeParam

    if (activeParam.type === 'clip') {
      executeOperation(ProjectOps.removeKeyframe, { clipId: activeClip.id, paramName, keyframeId })
    } else {
      executeOperation(ProjectOps.removeEffectKeyframe, {
        clipId: activeClip.id,
        effectId: activeParam.entityId,
        paramName,
        keyframeId,
      })
    }
  })

  const handleCloseScriptParamEditor = useEventCallback(({ target, code }: EditorResult) => {
    saveKeyframe(target, 0, { value: new Delir.Values.Expression('javascript', code!) })
    setOpenedEditor(null)
  })

  const handleCloseExpressionEditor = useEventCallback(({ target, code }: EditorResult) => {
    if (!activeClip) return
    const { paramName } = target
    const expr = { language: 'typescript', code: code! }

    if (target.type === 'clip') {
      executeOperation(ProjectOps.modifyClipExpression, { clipId: activeClip.id, paramName, expr })
    } else {
      executeOperation(ProjectOps.modifyEffectExpression, {
        clipId: activeClip.id,
        effectId: target.entityId,
        paramName,
        expr,
      })
    }

    setOpenedEditor(null)
  })

  const handleRemoveEffect = useEventCallback((effectId: string) => {
    setOpenedEditor(null)
    executeOperation(ProjectOps.removeEffect, { holderClipId: activeClip!.id, effectId })
  })

  const renderParam = (
    entityType: ParameterTarget['type'],
    entity: Clip | SpreadType<Delir.Entity.Effect>,
    descriptor: Delir.AnyParameterTypeDescriptor,
  ): ReactNode => (
    <ParamRow
      key={`${entity.id}-${descriptor.paramName}`}
      clip={activeClip!}
      entity={entity}
      entityType={entityType}
      descriptor={descriptor}
      onChange={handleChangeParam}
      onOpenExpressionEditor={() => setOpenedEditor({ type: 'expression', clipId: activeClip!.id })}
      onOpenScriptParamEditor={() => setOpenedEditor({ type: 'scriptParam', clipId: activeClip!.id })}
    />
  )

  const renderCodeEditor = () => {
    if (!activeClip || !activeParam || !activeEntity || !activeDescriptor) return null
    // The editor doesn't follow when another clip is selected
    if (openedEditor?.clipId !== activeClip.id) return null

    if (openedEditor.type === 'expression') {
      return (
        <CodeEditor
          title={`Expression: ${activeDescriptor.label}`}
          target={activeParam}
          language="javascript"
          librarySet="expressionEditor"
          code={activeEntity.expressions[activeParam.paramName]?.code ?? ''}
          onClose={handleCloseExpressionEditor}
        />
      )
    }

    if (activeDescriptor.type !== 'CODE') return null

    const value = Delir.KeyframeCalcurator.calcKeyframeAt(
      currentPreviewFrame,
      activeClip.placedFrame,
      activeDescriptor,
      activeEntity.keyframes[activeParam.paramName] ?? [],
    ) as Delir.Values.Expression

    return (
      <CodeEditor
        title={`Code: ${activeDescriptor.label}`}
        target={activeParam}
        language={value.language}
        librarySet="scriptEditor"
        code={value.code}
        onClose={handleCloseScriptParamEditor}
      />
    )
  }

  const keyframes = activeParam && activeEntity?.keyframes[activeParam.paramName]

  return (
    <div className="flex h-full min-h-0 w-full">
      {/* The width is the same as the layer labels, to align the graph with the timeline */}
      <div className="w-70 flex-none overflow-auto border-r border-border py-1 [scrollbar-width:thin]">
        {activeClip && (
          <ContextMenu.Root>
            <ContextMenu.Trigger className="min-h-full">
              {getDescriptors('clip', activeClip).map((descriptor) => renderParam('clip', activeClip, descriptor))}
              <EffectList
                clip={activeClip}
                renderParam={(effect, descriptor) => renderParam('effect', effect, descriptor)}
                onRemoveEffect={handleRemoveEffect}
              />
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
            {activeComp &&
              measures.map((point) => (
                <div
                  key={point.index}
                  className={twm(
                    'absolute h-full border-l border-dashed border-foreground pt-0.5 pl-0.5 text-[8px] opacity-20',
                    point.frameNumber % 10 === 0 && 'border-solid opacity-50',
                  )}
                  style={{ left: point.left }}
                >
                  {point.frameNumber}
                </div>
              ))}
          </div>
        </div>
        {activeComp && activeClip && activeParam && activeDescriptor && keyframes && (
          <KeyframeGraph
            composition={activeComp}
            parentClip={activeClip}
            descriptor={activeDescriptor}
            keyframes={keyframes}
            width={graphSize.width}
            height={graphSize.height}
            scrollLeft={scrollLeft}
            pxPerSec={pxPerSec}
            scale={scale}
            onRemoveKeyframe={handleRemoveKeyframe}
            onModifyKeyframe={handleModifyKeyframe}
          />
        )}
      </div>
    </div>
  )
}
