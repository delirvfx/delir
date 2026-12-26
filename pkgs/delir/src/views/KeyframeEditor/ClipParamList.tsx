import type { ClipId } from '@delirvfx/core2/document'
import { ContextMenu } from '@/components/ContextMenu'
import { AddEffectButton } from './AddEffectButton'
import type { OpenedEditor } from './CurvePanel'
import { EffectList } from './EffectList'
import { EffectMenuItems } from './EffectMenuItems'
import { ParamRow } from './ParamRow'
import { listParams, type ParamEntry } from './params'

/** Parameters of the clip and its effects. Rows have to line up with `KeyframeTracks` */
export const ClipParamList = ({
  clipId,
  onOpenEditor,
}: {
  clipId: ClipId
  onOpenEditor: (editor: OpenedEditor | null) => void
}) => {
  const renderParam = (param: ParamEntry) => (
    <ParamRow
      key={`${param.target.entityId}-${param.target.paramName}`}
      clipId={clipId}
      param={param}
      onOpenEditor={(type) => onOpenEditor({ type, clipId })}
    />
  )

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger className="bg-background-dark">
        {listParams('clip', clipId).map(renderParam)}
        <EffectList
          clipId={clipId}
          renderParams={(effectId) => listParams('effect', effectId).map(renderParam)}
          onRemove={() => onOpenEditor(null)}
        />
        <AddEffectButton clipId={clipId} />
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <EffectMenuItems clipId={clipId} />
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
