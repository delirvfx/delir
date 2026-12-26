import type { ClipId, EffectId } from '@delirvfx/core2/document'
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/react'
import { isSortable, useSortable } from '@dnd-kit/react/sortable'
import { GripVertical, TriangleAlert, WandSparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import { FakeInput } from '@/components/FakeInput'
import { delir } from '@/domain/delir'
import { getPositionAt } from '@/domain/Project/operations'
import { useChildIds } from '@/hooks/useChildIds'
import { useEntity } from '@/hooks/useEntity'
import { usePreviewState } from '@/hooks/usePreviewState'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { EffectMenuItems } from './EffectMenuItems'

/** Effects of the clip with their parameters, sortable by dragging */
export const EffectList = ({
  clipId,
  renderParams,
  onRemove,
}: {
  clipId: ClipId
  renderParams: (effectId: EffectId) => ReactNode
  onRemove: () => void
}) => {
  const effectIds = useChildIds('effects', clipId)

  const handleDragEnd = useEventCallback(({ canceled, operation: { source } }: DragEndEvent) => {
    if (canceled || !isSortable(source) || source.initialIndex === source.index) return
    const effectId = String(source.id)
    delir.commands.effects.move(effectId, getPositionAt(effectIds, effectId, source.index))
  })

  return (
    <DragDropProvider onDragEnd={handleDragEnd}>
      {effectIds.map((effectId, index) => (
        <EffectListItem
          key={effectId}
          clipId={clipId}
          effectId={effectId}
          index={index}
          renderParams={renderParams}
          onRemove={onRemove}
        />
      ))}
    </DragDropProvider>
  )
}

const EffectListItem = ({
  clipId,
  effectId,
  index,
  renderParams,
  onRemove,
}: {
  clipId: ClipId
  effectId: EffectId
  index: number
  renderParams: (effectId: EffectId) => ReactNode
  onRemove: () => void
}) => {
  const t = useTranslation()
  const { ref, handleRef } = useSortable({ id: effectId, index })
  const effect = useEntity('effects', effectId)
  const error = usePreviewState().effectErrors.get(effectId)

  const handleChangeReferenceName = useEventCallback((referenceName: string | undefined) => {
    delir.commands.effects.update(effectId, { referenceName: referenceName ?? null })
  })

  if (!effect) return null

  const { processor, referenceName } = effect
  const plugin = delir.getPlugins().find(({ id }) => id === processor)

  const removeEffect = () => {
    onRemove()
    delir.commands.effects.remove(effectId)
  }

  return (
    <div ref={ref} title={plugin ? error : t('keyframeEditor.pluginMissing', { processorId: processor })}>
      <ContextMenu.Root>
        <ContextMenu.Trigger className="flex h-6 items-center gap-1 bg-muted pr-1 pl-1">
          <span ref={handleRef} className="flex-none cursor-grab">
            <GripVertical size={12} />
          </span>
          {plugin ? (
            <>
              {error === undefined ? (
                <WandSparkles size={12} className="flex-none" />
              ) : (
                <TriangleAlert size={12} className="flex-none text-danger" />
              )}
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
              <ContextMenu.Item onClick={removeEffect}>{t('keyframeEditor.contextMenu.removeEffect')}</ContextMenu.Item>
              {plugin && referenceName != null && (
                <ContextMenu.Item onClick={() => navigator.clipboard.writeText(referenceName)}>
                  {t('keyframeEditor.contextMenu.copyReferenceName')}
                </ContextMenu.Item>
              )}
              <ContextMenu.Separator />
              <EffectMenuItems clipId={clipId} />
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
      {renderParams(effectId)}
    </div>
  )
}
