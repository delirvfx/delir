import type * as Delir from '@delirvfx/core'
import { DragDropProvider, type DragEndEvent } from '@dnd-kit/react'
import { isSortable, useSortable } from '@dnd-kit/react/sortable'
import { useFleurContext, useStore } from '@fleur/react'
import { GripVertical, TriangleAlert, WandSparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { ContextMenu } from '@/components/ContextMenu'
import { FakeInput } from '@/components/FakeInput'
import * as ProjectOps from '@/domain/Project/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import type { SpreadType } from '@/utils/Spread'
import { EffectMenuItems } from './EffectMenuItems'

type Effect = SpreadType<Delir.Entity.Effect>

/** Effects of the clip with their parameters, sortable by dragging */
export const EffectList = ({
  clip,
  renderParams,
  onRemove,
}: {
  clip: SpreadType<Delir.Entity.Clip>
  renderParams: (effect: Effect) => ReactNode
  onRemove: () => void
}) => {
  const { executeOperation } = useFleurContext()

  const handleDragEnd = useEventCallback(({ canceled, operation: { source } }: DragEndEvent) => {
    if (canceled || !isSortable(source) || source.initialIndex === source.index) return
    executeOperation(ProjectOps.moveEffectOrder, { effectId: String(source.id), newIndex: source.index })
  })

  return (
    <DragDropProvider onDragEnd={handleDragEnd}>
      {clip.effects.map((effect, index) => (
        <EffectListItem
          key={effect.id}
          clipId={clip.id}
          effect={effect}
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
  effect,
  index,
  renderParams,
  onRemove,
}: {
  clipId: string
  effect: Effect
  index: number
  renderParams: (effect: Effect) => ReactNode
  onRemove: () => void
}) => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const { ref, handleRef } = useSortable({ id: effect.id, index })
  const plugin = useStore((getStore) =>
    getStore(RendererStore)
      .getPostEffectPlugins()
      .find((entry) => entry.id === effect.processor),
  )

  const handleChangeReferenceName = useEventCallback((referenceName: string | undefined) => {
    executeOperation(ProjectOps.modifyEffect, {
      clipId,
      effectId: effect.id,
      patch: { referenceName: referenceName ?? null },
    })
  })

  const removeEffect = () => {
    onRemove()
    executeOperation(ProjectOps.removeEffect, { holderClipId: clipId, effectId: effect.id })
  }

  return (
    <div ref={ref} title={plugin ? undefined : t('keyframeEditor.pluginMissing', { processorId: effect.processor })}>
      <ContextMenu.Root>
        <ContextMenu.Trigger className="flex h-6 items-center gap-2 bg-muted pr-1 pl-6">
          <span ref={handleRef} className="flex-none cursor-grab">
            <GripVertical size={12} />
          </span>
          {plugin ? (
            <>
              <WandSparkles size={12} className="flex-none" />
              <FakeInput
                $size="sm"
                className="min-w-0"
                value={effect.referenceName}
                placeholder={plugin.name}
                onChange={handleChangeReferenceName}
              />
              {effect.referenceName != null && (
                <span className="type-section truncate text-muted-foreground">{plugin.name}</span>
              )}
            </>
          ) : (
            <>
              <TriangleAlert size={12} className="flex-none text-danger" />
              <span className="truncate text-danger">{effect.processor}</span>
            </>
          )}
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Item onClick={removeEffect}>{t('keyframeEditor.contextMenu.removeEffect')}</ContextMenu.Item>
              {plugin && effect.referenceName != null && (
                <ContextMenu.Item onClick={() => native.clipboard.writeText(effect.referenceName!)}>
                  {t('keyframeEditor.contextMenu.copyReferenceName')}
                </ContextMenu.Item>
              )}
              <ContextMenu.Separator />
              <EffectMenuItems clipId={clipId} />
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
      {renderParams(effect)}
    </div>
  )
}
