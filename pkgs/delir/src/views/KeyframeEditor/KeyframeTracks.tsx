import type { ClipId, Keyframe, KeyframeId } from '@delirvfx/core2/document'
import type { TimelineView } from '@delirvfx/core2/geometry'
import { calcValueAt } from '@delirvfx/core2/keyframe'
import type { KeyboardEvent, MouseEvent } from 'react'
import { delir } from '@/domain/delir'
import { changeActiveParam } from '@/domain/Editor/operations'
import { setKeyframe } from '@/domain/Project/operations'
import { useActiveParam } from '@/hooks/useActiveParam'
import { useChildIds } from '@/hooks/useChildIds'
import { useEntity } from '@/hooks/useEntity'
import { useTrack } from '@/hooks/useTrack'
import { twm } from '@/utils/tailwind'
import { CLIP_APPEARANCES } from '../Timeline/clipAppearance'
import type { Snapping } from '../Timeline/useSnapping'
import { isInterpolated, isSameParam, listParams, type ParamEntry } from './params'
import { useKeyframeDrag } from './useKeyframeDrag'

/** Keyframes of the clip on the time axis. Rows have to line up with `ClipParamList` */
export const KeyframeTracks = ({
  clipId,
  view,
  snapping,
  activeKeyframeId,
  onSelectKeyframe,
}: {
  clipId: ClipId
  view: TimelineView
  snapping: Snapping
  activeKeyframeId: KeyframeId | null
  onSelectKeyframe: (keyframeId: KeyframeId | null) => void
}) => {
  const clip = useEntity('clips', clipId)
  const effectIds = useChildIds('effects', clipId)
  const activeParam = useActiveParam()
  if (!clip) return null

  const handleKeyDown = (e: KeyboardEvent) => {
    if ((e.key !== 'Delete' && e.key !== 'Backspace') || !activeParam || !activeKeyframeId) return
    delir.commands.keyframes.remove(activeKeyframeId)
    onSelectKeyframe(null)
  }

  const renderTrack = (param: ParamEntry) => (
    <Track
      key={`${param.target.entityId}-${param.target.paramName}`}
      param={param}
      placedFrame={clip.placedFrame}
      view={view}
      snapping={snapping}
      active={isSameParam(activeParam, param.target)}
      activeKeyframeId={activeKeyframeId}
      onSelectKeyframe={onSelectKeyframe}
    />
  )

  return (
    <div
      className="relative bg-background-dark outline-none"
      onKeyDown={handleKeyDown}
      tabIndex={-1}
      data-keyframe-tracks
      data-timeline-layer
      data-layer-id={clip.layerId}
    >
      <div
        className={twm('pointer-events-none absolute inset-y-0', CLIP_APPEARANCES[clip.renderer].tint)}
        style={{
          left: delir.timeline.framesToPixels(view, clip.placedFrame),
          width: delir.timeline.framesToPixels(view, clip.durationFrames),
        }}
      />
      {listParams('clip', clipId).map(renderTrack)}
      {effectIds.map((effectId) => (
        <div key={effectId}>
          <div className="relative h-6 bg-muted/50" />
          {listParams('effect', effectId).map(renderTrack)}
        </div>
      ))}
      {/* Next to the button to add an effect */}
      <div className="h-6" />
    </div>
  )
}

const Track = ({
  param: { target, descriptor },
  placedFrame,
  view,
  snapping,
  active,
  activeKeyframeId,
  onSelectKeyframe,
}: {
  param: ParamEntry
  placedFrame: number
  view: TimelineView
  snapping: Snapping
  active: boolean
  activeKeyframeId: KeyframeId | null
  onSelectKeyframe: (keyframeId: KeyframeId | null) => void
}) => {
  const { type, entityId, paramName } = target
  const keyframes = useTrack(entityId, paramName)
  const beginKeyframeDrag = useKeyframeDrag({ view, snapping })

  const toLeft = ({ frameOnClip }: Keyframe) => delir.timeline.framesToPixels(view, placedFrame + frameOnClip)

  const select = (keyframeId: KeyframeId | null) => {
    changeActiveParam(target)
    onSelectKeyframe(keyframeId)
  }

  const addKeyframe = (e: MouseEvent<HTMLDivElement>) => {
    const left = e.clientX - e.currentTarget.getBoundingClientRect().left
    const frameOnClip = delir.timeline.pixelsToFrames(view, left) - placedFrame
    if (!descriptor.animatable || frameOnClip < 0) return
    const value = calcValueAt(descriptor, keyframes, frameOnClip)
    setKeyframe({ type, ownerId: entityId, paramName, frameOnClip }, { value })
  }

  return (
    <div
      className={twm('relative h-6 border-b border-foreground/5', active && 'bg-foreground/10')}
      onMouseDown={() => select(null)}
      onDoubleClick={addKeyframe}
    >
      {descriptor.animatable &&
        keyframes.slice(0, -1).map((keyframe, idx) => (
          <div
            key={keyframe.id}
            className="group absolute inset-y-0 flex items-center"
            style={{ left: toLeft(keyframe), width: Math.max(0, toLeft(keyframes[idx + 1]) - toLeft(keyframe)) }}
            onMouseDown={(e) => {
              e.stopPropagation()
              select(keyframe.id)
            }}
          >
            <div
              className={twm(
                'w-full bg-foreground/25 group-hover:bg-foreground/50',
                isInterpolated(descriptor) ? 'h-1' : 'h-px',
                active && activeKeyframeId === keyframe.id && 'bg-keyframe-active',
              )}
            />
          </div>
        ))}
      {descriptor.animatable &&
        keyframes.map((keyframe) => (
          <div
            key={keyframe.id}
            className="absolute inset-y-0 -ml-1.5 flex w-3 items-center justify-center"
            style={{ left: toLeft(keyframe) }}
            onMouseDown={(e) => {
              e.stopPropagation()
              select(keyframe.id)
              beginKeyframeDrag(keyframe.id, e)
            }}
            onDoubleClick={(e) => {
              e.stopPropagation()
              delir.preview.seek(placedFrame + keyframe.frameOnClip)
            }}
            data-keyframe-id={keyframe.id}
          >
            <div
              className={twm(
                'size-2 rotate-45 bg-foreground',
                active && activeKeyframeId === keyframe.id && 'bg-keyframe-active',
              )}
            />
          </div>
        ))}
    </div>
  )
}
