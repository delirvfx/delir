import * as Delir from '@delirvfx/core'
import { useFleurContext, useStore } from '@fleur/react'
import { Clock, SquareFunction } from 'lucide-react'
import { Button } from '@/components/Button'
import { ContextMenu } from '@/components/ContextMenu'
import { PropertyInput } from '@/components/PropertyInput/PropertyInput'
import EditorStore from '@/domain/Editor/EditorStore'
import * as EditorOps from '@/domain/Editor/operations'
import { getCurrentPreviewFrame } from '@/domain/Editor/selectors'
import type { ParameterTarget } from '@/domain/Editor/types'
import { getProject } from '@/domain/Project/selectors'
import RendererStore from '@/domain/Renderer/RendererStore'
import type { SpreadType } from '@/utils/Spread'
import { twm } from '@/utils/tailwind'
import { EffectMenuItems } from './EffectMenuItems'
import t from './KeyframeEditor.i18n'

/** Row to edit a parameter of a clip or an effect */
export const ParamRow = ({
  clip,
  entity,
  entityType,
  descriptor,
  onChange,
  onOpenExpressionEditor,
  onOpenScriptParamEditor,
}: {
  clip: SpreadType<Delir.Entity.Clip>
  /** Owner of the parameter */
  entity: SpreadType<Delir.Entity.Clip> | SpreadType<Delir.Entity.Effect>
  entityType: ParameterTarget['type']
  descriptor: Delir.AnyParameterTypeDescriptor
  onChange: (target: ParameterTarget, value: Delir.Entity.KeyframeValueTypes) => void
  onOpenExpressionEditor: () => void
  onOpenScriptParamEditor: () => void
}) => {
  const { executeOperation } = useFleurContext()
  const { activeParam, currentPreviewFrame, project, userCodeException } = useStore((getStore) => ({
    activeParam: getStore(EditorStore).getActiveParam(),
    currentPreviewFrame: getCurrentPreviewFrame(getStore),
    project: getProject(getStore),
    userCodeException: getStore(RendererStore).getUserCodeException(),
  }))

  const { paramName, animatable } = descriptor
  const target: ParameterTarget = { type: entityType, entityId: entity.id, paramName }
  const keyframes = entity.keyframes[paramName] ?? []
  const errorLocation = userCodeException?.location

  const isTargeted = (other: ParameterTarget | typeof errorLocation | null) =>
    other?.type === entityType && other.entityId === entity.id && other.paramName === paramName

  const selectParam = () => executeOperation(EditorOps.changeActiveParam, { target })

  const openExpressionEditor = () => {
    selectParam()
    onOpenExpressionEditor()
  }

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        className={twm(
          'flex h-6 items-center gap-1 px-1 transition-colors duration-100',
          isTargeted(activeParam) && 'bg-foreground/20',
          isTargeted(errorLocation) && 'bg-danger/50',
        )}
        onClick={selectParam}
      >
        <span
          className={twm('size-4 flex-none opacity-30', entity.expressions[paramName]?.code && 'opacity-100')}
          onClick={openExpressionEditor}
        >
          {animatable && <SquareFunction size={14} />}
        </span>
        <span className={twm('size-4 flex-none opacity-30', keyframes.length > 0 && 'opacity-100')}>
          {animatable && <Clock size={14} />}
        </span>
        <span className="min-w-0 flex-1 truncate">{descriptor.label}</span>
        <div className="flex w-20 flex-none items-center">
          {descriptor.type === 'CODE' ? (
            <Button $variant="secondary" $size="sm" className="h-5" onClick={onOpenScriptParamEditor}>
              {t(t.k.editScriptParam)}
            </Button>
          ) : (
            <PropertyInput
              assets={project?.assets ?? null}
              descriptor={descriptor}
              value={Delir.KeyframeCalcurator.calcKeyframeAt(
                currentPreviewFrame,
                clip.placedFrame,
                descriptor,
                keyframes,
              )}
              onChange={(_, value) => onChange(target, value)}
            />
          )}
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Item disabled={entityType === 'clip' && !animatable} onClick={openExpressionEditor}>
              {t(t.k.contextMenu.expression)}
            </ContextMenu.Item>
            <ContextMenu.Separator />
            <ContextMenu.Item onClick={() => native.clipboard.writeText(paramName)}>
              {t(t.k.contextMenu.copyParamName)}
            </ContextMenu.Item>
            <ContextMenu.Separator />
            <EffectMenuItems clipId={clip.id} />
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
