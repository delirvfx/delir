import type { ClipId, Keyframe, ParamValue } from '@delirvfx/core2/document'
import { UserCodeException } from '@delirvfx/core2/exceptions'
import { calcValueAt } from '@delirvfx/core2/keyframe'
import { ChevronLeft, ChevronRight, Diamond, SquareFunction } from 'lucide-react'
import { Button } from '@/components/Button'
import { ContextMenu } from '@/components/ContextMenu'
import { PropertyInput } from '@/components/PropertyInput/PropertyInput'
import { delir } from '@/domain/delir'
import { changeActiveParam } from '@/domain/Editor/operations'
import { setKeyframe } from '@/domain/Project/operations'
import { useActiveParam } from '@/hooks/useActiveParam'
import { useEntity } from '@/hooks/useEntity'
import { usePreviewFrame } from '@/hooks/usePreviewFrame'
import { usePreviewState } from '@/hooks/usePreviewState'
import { useTrack } from '@/hooks/useTrack'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'
import type { OpenedEditor } from './CurvePanel'
import { EffectMenuItems } from './EffectMenuItems'
import { isSameParam, type ParamEntry } from './params'

/** Row to edit a parameter of a clip or an effect */
export const ParamRow = ({
  clipId,
  param,
  onOpenEditor,
}: {
  clipId: ClipId
  param: ParamEntry
  onOpenEditor: (type: OpenedEditor['type']) => void
}) => {
  const t = useTranslation()
  const { target, descriptor } = param
  const { paramName, animatable } = descriptor
  const activeParam = useActiveParam()
  const { error } = usePreviewState()
  const owner = useEntity<'clips' | 'effects'>(target.type === 'clip' ? 'clips' : 'effects', target.entityId)
  const errorLocation = error instanceof UserCodeException ? error.location : null

  const selectParam = () => changeActiveParam(target)

  const openEditor = (type: OpenedEditor['type']) => {
    selectParam()
    onOpenEditor(type)
  }

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        className={twm(
          'flex h-6 items-center gap-1 border-b border-foreground/5 pr-1 pl-5 transition-colors duration-100',
          // Aligned with the name of the effect
          param.target.type === 'effect' && 'pl-9',
          isSameParam(activeParam, target) && 'bg-foreground/20',
          isSameParam(errorLocation, target) && 'bg-danger/50',
        )}
        onClick={selectParam}
      >
        <span className="min-w-0 flex-1 truncate" title={descriptor.label}>
          {descriptor.label}
        </span>
        {animatable && (
          <>
            <span
              className={twm('size-4 flex-none opacity-30', owner?.expressions[paramName]?.code && 'opacity-100')}
              onClick={() => openEditor('expression')}
            >
              <SquareFunction size={14} />
            </span>
            <span className="flex w-9 flex-none items-center">
              <KeyframeNavigation clipId={clipId} param={param} />
            </span>
          </>
        )}
        <div className="flex w-20 flex-none items-center *:min-w-0">
          {descriptor.type === 'CODE' ? (
            <Button $variant="secondary" $size="sm" className="h-5" onClick={() => openEditor('scriptParam')}>
              {t('keyframeEditor.editScriptParam')}
            </Button>
          ) : (
            <CurrentValueInput clipId={clipId} param={param} />
          )}
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Item disabled={target.type === 'clip' && !animatable} onClick={() => openEditor('expression')}>
              {t('keyframeEditor.contextMenu.expression')}
            </ContextMenu.Item>
            <ContextMenu.Item onClick={() => navigator.clipboard.writeText(paramName)}>
              {t('keyframeEditor.contextMenu.copyParamName')}
            </ContextMenu.Item>
            <ContextMenu.Separator />
            <EffectMenuItems clipId={clipId} />
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

/** Subscribe to the value at the shown frame, which changes on every frame while playing */
const useCurrentValue = (clipId: ClipId, { target, descriptor }: ParamEntry) => {
  const placedFrame = useEntity('clips', clipId)?.placedFrame ?? 0
  const keyframes = useTrack(target.entityId, target.paramName)
  const frameOnClip = usePreviewFrame() - placedFrame
  return { placedFrame, keyframes, frameOnClip, value: calcValueAt(descriptor, keyframes, frameOnClip) }
}

/** Separated from the row because it is rendered on every frame */
const CurrentValueInput = ({ clipId, param }: { clipId: ClipId; param: ParamEntry }) => {
  const { placedFrame, value } = useCurrentValue(clipId, param)
  const { type, entityId, paramName } = param.target

  const handleChange = useEventCallback((value: ParamValue) => {
    // Read the frame again, because it can move between rendering and the event
    const frameOnClip = delir.preview.getFrame() - placedFrame
    setKeyframe({ type, ownerId: entityId, paramName, frameOnClip }, { value })
  })

  return <PropertyInput descriptor={param.descriptor} value={value} onChange={handleChange} />
}

/** Buttons to go to the keyframes around the shown frame, and to put one there */
const KeyframeNavigation = ({ clipId, param }: { clipId: ClipId; param: ParamEntry }) => {
  const t = useTranslation()
  const { placedFrame, keyframes, frameOnClip, value } = useCurrentValue(clipId, param)
  const { type, entityId, paramName } = param.target
  const previousKeyframe = keyframes.findLast((keyframe) => keyframe.frameOnClip < frameOnClip)
  const currentKeyframe = keyframes.find((keyframe) => keyframe.frameOnClip === frameOnClip)
  const nextKeyframe = keyframes.find((keyframe) => keyframe.frameOnClip > frameOnClip)

  const seekToKeyframe = (keyframe: Keyframe) => delir.preview.seek(placedFrame + keyframe.frameOnClip)

  const toggleKeyframe = () => {
    if (currentKeyframe) delir.commands.keyframes.remove(currentKeyframe.id)
    else setKeyframe({ type, ownerId: entityId, paramName, frameOnClip }, { value })
  }

  return (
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
        disabled={frameOnClip < 0}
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
  )
}
