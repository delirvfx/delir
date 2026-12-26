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
import { useEventCallback } from '@/utils/hooks'
import type { SpreadType } from '@/utils/Spread'
import { EffectMenuItems } from './EffectMenuItems'
import t from './KeyframeEditor.i18n'

type Effect = SpreadType<Delir.Entity.Effect>

/** Effects of the clip with their parameters, sortable by dragging */
export const EffectList = ({
  clip,
  renderParam,
  onRemoveEffect,
}: {
  clip: SpreadType<Delir.Entity.Clip>
  renderParam: (effect: Effect, descriptor: Delir.AnyParameterTypeDescriptor) => ReactNode
  onRemoveEffect: (effectId: string) => void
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
          renderParam={renderParam}
          onRemove={onRemoveEffect}
        />
      ))}
    </DragDropProvider>
  )
}

const EffectListItem = ({
  clipId,
  effect,
  index,
  renderParam,
  onRemove,
}: {
  clipId: string
  effect: Effect
  index: number
  renderParam: (effect: Effect, descriptor: Delir.AnyParameterTypeDescriptor) => ReactNode
  onRemove: (effectId: string) => void
}) => {
  const { executeOperation, getStore } = useFleurContext()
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

  return (
    <div
      ref={ref}
      className="mt-1"
      title={plugin ? undefined : t(t.k.pluginMissing, { processorId: effect.processor })}
    >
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
              <ContextMenu.Item onClick={() => onRemove(effect.id)}>{t(t.k.contextMenu.removeEffect)}</ContextMenu.Item>
              {plugin && effect.referenceName != null && (
                <ContextMenu.Item onClick={() => native.clipboard.writeText(effect.referenceName!)}>
                  {t(t.k.contextMenu.copyReferenceName)}
                </ContextMenu.Item>
              )}
              <ContextMenu.Separator />
              <EffectMenuItems clipId={clipId} />
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
      {plugin &&
        getStore(RendererStore)
          .getPostEffectParametersById(effect.processor)
          ?.map((descriptor) => renderParam(effect, descriptor))}
    </div>
  )
}
