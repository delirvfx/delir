import {
  type AnyParameterTypeDescriptor,
  type ClipId,
  calcValueAt,
  type ParamValue,
  UserCodeException,
} from '@delirvfx/core2'
import { Clock, SquareFunction } from 'lucide-react'
import { Button } from '@/components/Button'
import { ContextMenu } from '@/components/ContextMenu'
import { PropertyInput } from '@/components/PropertyInput/PropertyInput'
import { delir } from '@/domain/delir'
import { changeActiveParam } from '@/domain/Editor/operations'
import type { ParameterTarget } from '@/domain/Editor/types'
import { setKeyframe } from '@/domain/Project/operations'
import { useActiveParam } from '@/hooks/useActiveParam'
import { useEntity } from '@/hooks/useEntity'
import { usePreviewFrame } from '@/hooks/usePreviewFrame'
import { usePreviewState } from '@/hooks/usePreviewState'
import { useTrack } from '@/hooks/useTrack'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'
import { EffectMenuItems } from './EffectMenuItems'
import t from './KeyframeEditor.i18n'

export type CodeEditorType = 'expression' | 'scriptParam'

/** Row to edit a parameter of a clip or an effect */
export const ParamRow = ({
  clipId,
  ownerType,
  ownerId,
  descriptor,
  onOpenEditor,
}: {
  clipId: ClipId
  ownerType: ParameterTarget['type']
  ownerId: string
  descriptor: AnyParameterTypeDescriptor
  onOpenEditor: (type: CodeEditorType) => void
}) => {
  const { paramName, animatable } = descriptor
  const activeParam = useActiveParam()
  const { error } = usePreviewState()
  const owner = useEntity<'clips' | 'effects'>(ownerType === 'clip' ? 'clips' : 'effects', ownerId)
  const track = useTrack(ownerId, paramName)

  const isTargeted = (target: ParameterTarget | null) =>
    target?.type === ownerType && target.entityId === ownerId && target.paramName === paramName

  const selectParam = () => changeActiveParam({ type: ownerType, entityId: ownerId, paramName })

  const openExpressionEditor = () => {
    selectParam()
    onOpenEditor('expression')
  }

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        className={twm(
          'flex h-6 items-center gap-1 px-1 transition-colors duration-100',
          isTargeted(activeParam) && 'bg-foreground/20',
          error instanceof UserCodeException && isTargeted(error.location) && 'bg-danger/50',
        )}
        onClick={selectParam}
      >
        <span
          className={twm('size-4 flex-none opacity-30', owner?.expressions[paramName]?.code && 'opacity-100')}
          onClick={openExpressionEditor}
        >
          {animatable && <SquareFunction size={14} />}
        </span>
        <span className={twm('size-4 flex-none opacity-30', track.length > 0 && 'opacity-100')}>
          {animatable && <Clock size={14} />}
        </span>
        <span className="min-w-0 flex-1 truncate">{descriptor.label}</span>
        <div className="flex w-20 flex-none items-center">
          {descriptor.type === 'CODE' ? (
            <Button $variant="secondary" $size="sm" className="h-5" onClick={() => onOpenEditor('scriptParam')}>
              {t(t.k.editScriptParam)}
            </Button>
          ) : (
            <CurrentValueInput clipId={clipId} ownerType={ownerType} ownerId={ownerId} descriptor={descriptor} />
          )}
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Item disabled={ownerType === 'clip' && !animatable} onClick={openExpressionEditor}>
              {t(t.k.contextMenu.expression)}
            </ContextMenu.Item>
            <ContextMenu.Separator />
            <ContextMenu.Item onClick={() => native.clipboard.writeText(paramName)}>
              {t(t.k.contextMenu.copyParamName)}
            </ContextMenu.Item>
            <ContextMenu.Separator />
            <EffectMenuItems clipId={clipId} />
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}

/** Input for the value at the shown frame. Separated from the row because it is rendered on every frame. */
const CurrentValueInput = ({
  clipId,
  ownerType,
  ownerId,
  descriptor,
}: {
  clipId: ClipId
  ownerType: ParameterTarget['type']
  ownerId: string
  descriptor: AnyParameterTypeDescriptor
}) => {
  const { paramName } = descriptor
  const placedFrame = useEntity('clips', clipId)?.placedFrame ?? 0
  const track = useTrack(ownerId, paramName)
  const frame = usePreviewFrame()

  const handleChange = useEventCallback((value: ParamValue) => {
    // Read the frame again, because it can move between rendering and the event
    const frameOnClip = delir.preview.getFrame() - placedFrame
    setKeyframe({ type: ownerType, ownerId, paramName, frameOnClip }, { value })
  })

  return (
    <PropertyInput
      descriptor={descriptor}
      value={calcValueAt(descriptor, track, frame - placedFrame)}
      onChange={handleChange}
    />
  )
}
