import type * as Delir from '@delirvfx/core'
import { useFleurContext } from '@fleur/react'
import { ContextMenu } from '@/components/ContextMenu'
import type { SpreadType } from '@/utils/Spread'
import { AddEffectButton } from './AddEffectButton'
import type { OpenedEditor } from './CurvePanel'
import { EffectList } from './EffectList'
import { EffectMenuItems } from './EffectMenuItems'
import { ParamRow } from './ParamRow'
import { getClipParams, getEffectParams, type ParamEntry } from './params'

/** Parameters of the clip and its effects. Rows have to line up with `KeyframeTracks` */
export const ClipParamList = ({
  clip,
  onOpenEditor,
}: {
  clip: SpreadType<Delir.Entity.Clip>
  onOpenEditor: (editor: OpenedEditor | null) => void
}) => {
  const { getStore } = useFleurContext()

  const renderParam = (param: ParamEntry) => (
    <ParamRow
      key={`${param.target.entityId}-${param.target.paramName}`}
      clip={clip}
      param={param}
      onOpenEditor={(type) => onOpenEditor({ type, clipId: clip.id })}
    />
  )

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="bg-background-dark">
        {getClipParams(clip).map(renderParam)}
        <EffectList
          clip={clip}
          renderParams={(effect) => getEffectParams(getStore, effect).map(renderParam)}
          onRemove={() => onOpenEditor(null)}
        />
        <AddEffectButton clipId={clip.id} />
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <EffectMenuItems clipId={clip.id} />
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
