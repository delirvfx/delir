import * as Delir from '@delirvfx/core'
import { useFleurContext, useStore } from '@fleur/react'
import { ChevronLeft, ChevronRight, Diamond, SquareFunction } from 'lucide-react'
import { Button } from '@/components/Button'
import { ContextMenu } from '@/components/ContextMenu'
import { PropertyInput } from '@/components/PropertyInput/PropertyInput'
import EditorStore from '@/domain/Editor/EditorStore'
import * as EditorOps from '@/domain/Editor/operations'
import { getCurrentPreviewFrame } from '@/domain/Editor/selectors'
import { getProject } from '@/domain/Project/selectors'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useTranslation } from '@/locales'
import type { SpreadType } from '@/utils/Spread'
import { twm } from '@/utils/tailwind'
import type { OpenedEditor } from './CurvePanel'
import { EffectMenuItems } from './EffectMenuItems'
import { isSameParam, type ParamEntry, sortKeyframes } from './params'
import { useKeyframeOperations } from './useKeyframeOperations'

/** Row to edit a parameter of a clip or an effect */
export const ParamRow = ({
  clip,
  param: { target, owner, descriptor },
  onOpenEditor,
}: {
  clip: SpreadType<Delir.Entity.Clip>
  param: ParamEntry
  onOpenEditor: (type: OpenedEditor['type']) => void
}) => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const { activeParam, currentPreviewFrame, project, userCodeException } = useStore((getStore) => ({
    activeParam: getStore(EditorStore).getActiveParam(),
    currentPreviewFrame: getCurrentPreviewFrame(getStore),
    project: getProject(getStore),
    userCodeException: getStore(RendererStore).getUserCodeException(),
  }))

  const { saveKeyframe, removeKeyframe } = useKeyframeOperations(clip.id)
  const { paramName, animatable } = descriptor
  const keyframes = sortKeyframes(owner.keyframes[paramName])
  const errorLocation = userCodeException?.location

  const currentFrameOnClip = currentPreviewFrame - clip.placedFrame
  const previousKeyframe = keyframes.findLast(({ frameOnClip }) => frameOnClip < currentFrameOnClip)
  const currentKeyframe = keyframes.find(({ frameOnClip }) => frameOnClip === currentFrameOnClip)
  const nextKeyframe = keyframes.find(({ frameOnClip }) => frameOnClip > currentFrameOnClip)

  const value = Delir.KeyframeCalcurator.calcKeyframeAt(currentPreviewFrame, clip.placedFrame, descriptor, keyframes)

  const selectParam = () => executeOperation(EditorOps.changeActiveParam, { target })

  const openEditor = (type: OpenedEditor['type']) => {
    selectParam()
    onOpenEditor(type)
  }

  const seekToKeyframe = (keyframe: Delir.Entity.Keyframe) =>
    executeOperation(EditorOps.seekPreviewFrame, { frame: clip.placedFrame + keyframe.frameOnClip })

  const toggleKeyframe = () => {
    if (currentKeyframe) removeKeyframe(target, currentKeyframe.id)
    else saveKeyframe(target, currentFrameOnClip, { value })
  }

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        className={twm(
          'flex h-6 items-center gap-1 border-b border-foreground/5 pr-1 pl-6 transition-colors duration-100',
          target.type === 'effect' && 'pl-10',
          isSameParam(activeParam, target) && 'bg-foreground/20',
          isSameParam(errorLocation ?? null, target) && 'bg-danger/50',
        )}
        onClick={selectParam}
      >
        <span
          className={twm('size-4 flex-none opacity-30', owner.expressions[paramName]?.code && 'opacity-100')}
          onClick={() => openEditor('expression')}
        >
          {animatable && <SquareFunction size={14} />}
        </span>
        <span className="flex w-9 flex-none items-center">
          {animatable && (
            <>
              <button
                type="button"
                className="disabled:opacity-20"
                aria-label={t('keyframeEditor.previousKeyframe')}
                disabled={!previousKeyframe}
                onClick={() => seekToKeyframe(previousKeyframe!)}
              >
                <ChevronLeft size={12} />
              </button>
              <button
                type="button"
                className={twm('opacity-30', keyframes.length > 0 && 'opacity-100')}
                aria-label={t('keyframeEditor.toggleKeyframe')}
                aria-pressed={!!currentKeyframe}
                disabled={currentFrameOnClip < 0}
                onClick={toggleKeyframe}
              >
                <Diamond size={11} className={currentKeyframe && 'fill-keyframe-active text-keyframe-active'} />
              </button>
              <button
                type="button"
                className="disabled:opacity-20"
                aria-label={t('keyframeEditor.nextKeyframe')}
                disabled={!nextKeyframe}
                onClick={() => seekToKeyframe(nextKeyframe!)}
              >
                <ChevronRight size={12} />
              </button>
            </>
          )}
        </span>
        <span className="min-w-0 flex-1 truncate">{descriptor.label}</span>
        <div className="flex w-20 flex-none items-center">
          {descriptor.type === 'CODE' ? (
            <Button $variant="secondary" $size="sm" className="h-5" onClick={() => openEditor('scriptParam')}>
              {t('keyframeEditor.editScriptParam')}
            </Button>
          ) : (
            <PropertyInput
              assets={project?.assets ?? null}
              descriptor={descriptor}
              value={value}
              onChange={(_, value) => saveKeyframe(target, currentFrameOnClip, { value })}
            />
          )}
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Item disabled={target.type === 'clip' && !animatable} onClick={() => openEditor('expression')}>
              {t('keyframeEditor.contextMenu.expression')}
            </ContextMenu.Item>
            <ContextMenu.Item onClick={() => native.clipboard.writeText(paramName)}>
              {t('keyframeEditor.contextMenu.copyParamName')}
            </ContextMenu.Item>
            <ContextMenu.Separator />
            <EffectMenuItems clipId={clip.id} />
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
