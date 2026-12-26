import * as Delir from '@delirvfx/core'
import { useFleurContext, useStore } from '@fleur/react'
import type { KeyboardEvent, MouseEvent } from 'react'
import EditorStore from '@/domain/Editor/EditorStore'
import * as EditorOps from '@/domain/Editor/operations'
import type { SpreadType } from '@/utils/Spread'
import { twm } from '@/utils/tailwind'
import { CLIP_APPEARANCES } from '../Timeline/clipAppearance'
import type { TimelineScale } from '../Timeline/timelineScale'
import type { Snapping } from '../Timeline/useSnapping'
import { getClipParams, getEffectParams, isInterpolated, isSameParam, type ParamEntry, sortKeyframes } from './params'
import { useKeyframeDrag } from './useKeyframeDrag'
import { useKeyframeOperations } from './useKeyframeOperations'

/** Keyframes of the clip on the time axis. Rows have to line up with `ClipParamList` */
export const KeyframeTracks = ({
  clip,
  layerId,
  scale,
  snapping,
  activeKeyframeId,
  onSelectKeyframe,
}: {
  clip: SpreadType<Delir.Entity.Clip>
  layerId: string
  scale: TimelineScale
  snapping: Snapping
  activeKeyframeId: string | null
  onSelectKeyframe: (keyframeId: string | null) => void
}) => {
  const { executeOperation, getStore } = useFleurContext()
  const activeParam = useStore((getStore) => getStore(EditorStore).getActiveParam())
  const { saveKeyframe, removeKeyframe } = useKeyframeOperations(clip.id)
  const { beginKeyframeDrag, getDisplayFrame } = useKeyframeDrag({ clip, scale, snapping })

  const handleKeyDown = (e: KeyboardEvent) => {
    if ((e.key !== 'Delete' && e.key !== 'Backspace') || !activeParam || !activeKeyframeId) return
    removeKeyframe(activeParam, activeKeyframeId)
    onSelectKeyframe(null)
  }

  const select = (param: ParamEntry, keyframeId: string | null) => {
    executeOperation(EditorOps.changeActiveParam, { target: param.target })
    onSelectKeyframe(keyframeId)
  }

  const addKeyframe = ({ target, owner, descriptor }: ParamEntry, e: MouseEvent<HTMLDivElement>) => {
    if (!descriptor.animatable) return

    const frame = scale.pxToFrames(e.clientX - e.currentTarget.getBoundingClientRect().left)
    if (frame < clip.placedFrame) return

    const keyframes = owner.keyframes[target.paramName] ?? []
    const value = Delir.KeyframeCalcurator.calcKeyframeAt(frame, clip.placedFrame, descriptor, keyframes)
    saveKeyframe(target, frame - clip.placedFrame, { value })
  }

  const renderTrack = (param: ParamEntry) => {
    const { target, owner, descriptor } = param
    const keyframes = sortKeyframes(owner.keyframes[target.paramName])
    const isActive = isSameParam(activeParam, target)
    const toLeft = (keyframe: Delir.Entity.Keyframe) => scale.framesToPx(clip.placedFrame + getDisplayFrame(keyframe))

    return (
      <div
        key={`${target.entityId}-${target.paramName}`}
        className={twm('relative h-6 border-b border-foreground/5', isActive && 'bg-foreground/10')}
        onMouseDown={() => select(param, null)}
        onDoubleClick={(e) => addKeyframe(param, e)}
      >
        {descriptor.animatable &&
          keyframes.slice(0, -1).map((keyframe, idx) => (
            <div
              key={keyframe.id}
              className="group absolute inset-y-0 flex items-center"
              style={{ left: toLeft(keyframe), width: Math.max(0, toLeft(keyframes[idx + 1]) - toLeft(keyframe)) }}
              onMouseDown={(e) => {
                e.stopPropagation()
                select(param, keyframe.id)
              }}
            >
              <div
                className={twm(
                  'w-full bg-foreground/25 group-hover:bg-foreground/50',
                  isInterpolated(descriptor) ? 'h-1' : 'h-px',
                  isActive && activeKeyframeId === keyframe.id && 'bg-keyframe-active',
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
                select(param, keyframe.id)
                beginKeyframeDrag(target, keyframe, e)
              }}
              onDoubleClick={(e) => {
                e.stopPropagation()
                executeOperation(EditorOps.seekPreviewFrame, { frame: clip.placedFrame + keyframe.frameOnClip })
              }}
              data-keyframe-id={keyframe.id}
            >
              <div
                className={twm(
                  'size-2 rotate-45 bg-foreground',
                  isActive && activeKeyframeId === keyframe.id && 'bg-keyframe-active',
                )}
              />
            </div>
          ))}
      </div>
    )
  }

  return (
    <div
      className="relative bg-background-dark outline-none"
      onKeyDown={handleKeyDown}
      tabIndex={-1}
      data-keyframe-tracks
      data-timeline-layer
      data-layer-id={layerId}
    >
      <div
        className={twm('pointer-events-none absolute inset-y-0', CLIP_APPEARANCES[clip.renderer].tint)}
        style={{ left: scale.framesToPx(clip.placedFrame), width: scale.framesToPx(clip.durationFrames) }}
      />
      {getClipParams(clip).map(renderTrack)}
      {clip.effects.map((effect) => (
        <div key={effect.id}>
          <div className="relative h-6 bg-muted/50" />
          {getEffectParams(getStore, effect).map(renderTrack)}
        </div>
      ))}
      {/* Next to the button to add an effect */}
      <div className="h-6" />
    </div>
  )
}
