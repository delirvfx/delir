import type { ClipId, EffectId } from '@delirvfx/core2'
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/react'
import { isSortable, useSortable } from '@dnd-kit/react/sortable'
import { GripVertical, TriangleAlert, WandSparkles } from 'lucide-react'
import { ContextMenu } from '@/components/ContextMenu'
import { FakeInput } from '@/components/FakeInput'
import { delir } from '@/domain/delir'
import { getParameters } from '@/domain/Project/operations'
import { useChildIds } from '@/hooks/useChildIds'
import { useEntity } from '@/hooks/useEntity'
import { useEventCallback } from '@/utils/hooks'
import { EffectMenuItems } from './EffectMenuItems'
import t from './KeyframeEditor.i18n'
import { type CodeEditorType, ParamRow } from './ParamRow'

/** Effects of the clip with their parameters, sortable by dragging */
export const EffectList = ({
  clipId,
  onOpenEditor,
  onRemoveEffect,
}: {
  clipId: ClipId
  onOpenEditor: (type: CodeEditorType) => void
  onRemoveEffect: (effectId: EffectId) => void
}) => {
  const effectIds = useChildIds('effects', clipId)

  const handleDragEnd = useEventCallback(({ canceled, operation: { source } }: DragEndEvent) => {
    if (canceled || !isSortable(source) || source.initialIndex === source.index) return
    const replacedId = effectIds[source.index]
    delir.commands.effects.move(
      String(source.id),
      source.index < source.initialIndex ? { before: replacedId } : { after: replacedId },
    )
  })

  return (
    <DragDropProvider onDragEnd={handleDragEnd}>
      {effectIds.map((effectId, index) => (
        <EffectListItem
          key={effectId}
          clipId={clipId}
          effectId={effectId}
          index={index}
          onOpenEditor={onOpenEditor}
          onRemove={onRemoveEffect}
        />
      ))}
    </DragDropProvider>
  )
}

const EffectListItem = ({
  clipId,
  effectId,
  index,
  onOpenEditor,
  onRemove,
}: {
  clipId: ClipId
  effectId: EffectId
  index: number
  onOpenEditor: (type: CodeEditorType) => void
  onRemove: (effectId: EffectId) => void
}) => {
  const { ref, handleRef } = useSortable({ id: effectId, index })
  const effect = useEntity('effects', effectId)

  const handleChangeReferenceName = useEventCallback((referenceName: string | undefined) => {
    delir.commands.effects.update(effectId, { referenceName: referenceName ?? null })
  })

  if (!effect) return null

  const { processor, referenceName } = effect
  const plugin = delir.getPlugins().find(({ id }) => id === processor)

  return (
    <div ref={ref} className="mt-1" title={plugin ? undefined : t(t.k.pluginMissing, { processorId: processor })}>
      <ContextMenu.Root>
        <ContextMenu.Trigger className="sticky top-0 z-1 mb-0.5 flex h-6 items-center gap-2 bg-muted px-1">
          <span ref={handleRef} className="flex-none cursor-grab">
            <GripVertical size={12} />
          </span>
          {plugin ? (
            <>
              <WandSparkles size={12} className="flex-none" />
              <FakeInput
                $size="sm"
                className="min-w-0"
                value={referenceName}
                placeholder={plugin.name}
                onChange={handleChangeReferenceName}
              />
              {referenceName != null && (
                <span className="type-section truncate text-muted-foreground">{plugin.name}</span>
              )}
            </>
          ) : (
            <>
              <TriangleAlert size={12} className="flex-none text-danger" />
              <span className="truncate text-danger">{processor}</span>
            </>
          )}
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item onClick={() => onRemove(effectId)}>{t(t.k.contextMenu.removeEffect)}</ContextMenu.Item>
              {plugin && referenceName != null && (
                <ContextMenu.Item onClick={() => native.clipboard.writeText(referenceName)}>
                  {t(t.k.contextMenu.copyReferenceName)}
                </ContextMenu.Item>
              )}
              <ContextMenu.Separator />
              <EffectMenuItems clipId={clipId} />
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
      {getParameters('effect', effectId).map((descriptor) => (
        <ParamRow
          key={descriptor.paramName}
          clipId={clipId}
          ownerType="effect"
          ownerId={effectId}
          descriptor={descriptor}
          onOpenEditor={onOpenEditor}
        />
      ))}
    </div>
  )
}
