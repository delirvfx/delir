import * as Delir from '@delirvfx/core'
import { useFleurContext, useStore } from '@fleur/react'
import { type KeyboardEvent, type MouseEvent, useState } from 'react'
import * as EditorOps from '@/domain/Editor/operations'
import { getCurrentPreviewFrame } from '@/domain/Editor/selectors'
import { trackMouseDrag } from '@/utils/mouseDrag'
import type { SpreadType } from '@/utils/Spread'
import { twm } from '@/utils/tailwind'
import type { TimelineScale } from '../Timeline/timelineScale'
import type { Snapping } from '../Timeline/useSnapping'
import type { ParamEntry } from './params'
import { useKeyframeDrag } from './useKeyframeDrag'
import { useKeyframeOperations } from './useKeyframeOperations'

type Keyframe = Delir.Entity.Keyframe

interface Point {
  x: number
  y: number
}

/** Curve from a keyframe to the next one, controlled by handles */
interface Transition {
  begin: Point
  end: Point
  /** Control points of the curve */
  controls: { easeOut: Point; easeIn: Point }
  /** Where to grab the control points */
  easeOutHandle: Point
  easeInHandle: Point
}

interface EasingDrag {
  type: 'ease-in' | 'ease-out'
  /** Keyframe that the transition begins from */
  keyframeId: string
  movement: Point
}

const EASING_HANDLE_RADIUS = 4
const KEYFRAME_SIZE = 8
/** Vertical space for keyframes on the edges of the graph */
const GRAPH_PADDING = 16

export const KeyframeGraph = ({
  clip,
  param: { target, descriptor },
  keyframes,
  width,
  height,
  scale,
  scrollLeft,
  snapping,
  activeKeyframeId,
  onSelectKeyframe,
}: {
  clip: SpreadType<Delir.Entity.Clip>
  param: ParamEntry
  /** Ordered by frame */
  keyframes: readonly Keyframe[]
  width: number
  height: number
  scale: TimelineScale
  scrollLeft: number
  snapping: Snapping
  activeKeyframeId: string | null
  onSelectKeyframe: (keyframeId: string | null) => void
}) => {
  const { executeOperation } = useFleurContext()
  const currentPreviewFrame = useStore((getStore) => getCurrentPreviewFrame(getStore))
  const { modifyKeyframes, removeKeyframe } = useKeyframeOperations(clip.id)
  const { beginKeyframeDrag, getDisplayFrame } = useKeyframeDrag({ clip, scale, snapping })
  const [easingDrag, setEasingDrag] = useState<EasingDrag | null>(null)

  const frameToX = (frame: number) => scale.framesToPx(frame) - scrollLeft
  const getX = (keyframe: Keyframe) => frameToX(clip.placedFrame + getDisplayFrame(keyframe))

  const isNumeric = descriptor.type === 'NUMBER' || descriptor.type === 'FLOAT'

  const handleKeyDown = (e: KeyboardEvent<SVGElement>) => {
    if ((e.key !== 'Delete' && e.key !== 'Backspace') || !activeKeyframeId) return
    removeKeyframe(target, activeKeyframeId)
    onSelectKeyframe(null)
  }

  const beginEasingDrag = (
    type: EasingDrag['type'],
    index: number,
    { begin, end, easeOutHandle, easeInHandle }: Transition,
    e: MouseEvent,
  ) => {
    if (e.button !== 0) return

    const keyframeId = keyframes[index].id
    const handle = type === 'ease-in' ? easeInHandle : easeOutHandle
    const rect = { width: end.x - begin.x, height: end.y - begin.y }

    onSelectKeyframe(keyframeId)
    trackMouseDrag(e, {
      onMove: (movement) => setEasingDrag({ type, keyframeId, movement }),
      onEnd: (movement) => {
        setEasingDrag(null)

        const easeParam: [number, number] = [
          (handle.x + movement.x - begin.x) / rect.width,
          // guard from division by 0
          rect.height === 0 ? 0 : (handle.y + movement.y - begin.y) / rect.height,
        ]
        modifyKeyframes(target, [
          type === 'ease-in'
            ? { keyframeId: keyframes[index + 1].id, patch: { easeInParam: easeParam } }
            : { keyframeId, patch: { easeOutParam: easeParam } },
        ])
      },
    })
  }

  const renderKeyframe = (keyframe: Keyframe, { x, y }: Point, fill?: string) => (
    <g
      transform={`translate(${x} ${y})`}
      onDoubleClick={() =>
        executeOperation(EditorOps.seekPreviewFrame, { frame: clip.placedFrame + keyframe.frameOnClip })
      }
      onMouseDown={(e) => {
        onSelectKeyframe(keyframe.id)
        beginKeyframeDrag(target, keyframe, e)
      }}
    >
      <rect
        className={twm(
          'rotate-45 fill-foreground transition-[fill] duration-200',
          keyframe.id === activeKeyframeId && 'fill-keyframe-active',
          fill && 'stroke-foreground',
          fill && keyframe.id === activeKeyframeId && 'stroke-keyframe-active',
        )}
        x={-KEYFRAME_SIZE / 2}
        y={-KEYFRAME_SIZE / 2}
        width={KEYFRAME_SIZE}
        height={KEYFRAME_SIZE}
        style={{ fill }}
      />
    </g>
  )

  const renderNumberKeyframes = () => {
    const { min, max } = calcValueRange(keyframes)
    const valueToY = (value: number) =>
      height - GRAPH_PADDING - ((height - GRAPH_PADDING * 2) * (value - min)) / (max - min)
    const toPoint = (keyframe: Keyframe): Point => ({ x: getX(keyframe), y: valueToY(keyframe.value as number) })

    const values = keyframes.map((keyframe) => keyframe.value as number)
    const currentValue = Delir.KeyframeCalcurator.calcKeyframeAt(
      currentPreviewFrame,
      clip.placedFrame,
      descriptor,
      keyframes,
    ) as number

    return (
      <>
        {[...new Set([Math.min(...values), Math.max(...values)])].map((value) => (
          <g key={value} className="pointer-events-none">
            <line className="stroke-foreground/10" x1={0} x2={width} y1={valueToY(value)} y2={valueToY(value)} />
            <text className="fill-foreground/50 text-[10px]" x={4} y={valueToY(value) - 3}>
              {Number(value.toFixed(2))}
            </text>
          </g>
        ))}
        {keyframes.slice(0, -1).map((keyframe, idx) => {
          const transition = buildTransition(
            keyframe,
            keyframes[idx + 1],
            toPoint(keyframe),
            toPoint(keyframes[idx + 1]),
          )
          const { begin, end, controls } = transition
          const activeDrag = easingDrag?.keyframeId === keyframe.id ? easingDrag : null
          const easeOutDrag = activeDrag?.type === 'ease-out' && activeDrag.movement
          const easeInDrag = activeDrag?.type === 'ease-in' && activeDrag.movement
          const easeOutHandle = movePoint(transition.easeOutHandle, easeOutDrag)
          const easeInHandle = movePoint(transition.easeInHandle, easeInDrag)
          const easeOut = easeOutDrag ? easeOutHandle : controls.easeOut
          const easeIn = easeInDrag ? easeInHandle : controls.easeIn
          const curve = `M ${begin.x} ${begin.y} C ${easeOut.x} ${easeOut.y} ${easeIn.x} ${easeIn.y} ${end.x} ${end.y}`

          return (
            <g key={keyframe.id}>
              {/* Wider than the visible curve, to be easy to click */}
              <path
                className="stroke-transparent"
                fill="none"
                strokeWidth="10"
                d={curve}
                onMouseDown={() => onSelectKeyframe(keyframe.id)}
              />
              <path
                className={twm(
                  'pointer-events-none stroke-foreground',
                  keyframe.id === activeKeyframeId && 'stroke-keyframe-active',
                )}
                fill="none"
                strokeWidth="1.5"
                d={curve}
              />
              <path
                className="pointer-events-none stroke-foreground/30"
                fill="none"
                d={`M ${begin.x} ${begin.y} L ${easeOutHandle.x} ${easeOutHandle.y} M ${end.x} ${end.y} L ${easeInHandle.x} ${easeInHandle.y}`}
              />
              <circle
                cx={easeInHandle.x}
                cy={easeInHandle.y}
                className="fill-keyframe-handle stroke-foreground"
                r={EASING_HANDLE_RADIUS}
                onMouseDown={(e) => beginEasingDrag('ease-in', idx, transition, e)}
                data-easing-handle="ease-in"
              />
              <circle
                cx={easeOutHandle.x}
                cy={easeOutHandle.y}
                className="fill-keyframe-handle stroke-foreground"
                r={EASING_HANDLE_RADIUS}
                onMouseDown={(e) => beginEasingDrag('ease-out', idx, transition, e)}
                data-easing-handle="ease-out"
              />
            </g>
          )
        })}
        {keyframes.map((keyframe) => (
          <g key={keyframe.id}>{renderKeyframe(keyframe, toPoint(keyframe))}</g>
        ))}
        <circle
          className="pointer-events-none fill-playhead"
          cx={frameToX(currentPreviewFrame)}
          cy={valueToY(currentValue)}
          r={3}
        />
      </>
    )
  }

  /** Keyframes whose values have no scale, placed on the center line */
  const renderFlatKeyframes = () => (
    <>
      <line
        className="stroke-foreground/50"
        x1={getX(keyframes[0])}
        x2={getX(keyframes.at(-1)!)}
        y1={height / 2}
        y2={height / 2}
      />
      {keyframes.map((keyframe) => (
        <g key={keyframe.id}>
          {renderKeyframe(
            keyframe,
            { x: getX(keyframe), y: height / 2 },
            descriptor.type === 'COLOR_RGB' || descriptor.type === 'COLOR_RGBA'
              ? (keyframe.value as Delir.Values.ColorRGBA).toString()
              : undefined,
          )}
        </g>
      ))}
    </>
  )

  return (
    <svg
      className="absolute inset-0 outline-none"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      onKeyDown={handleKeyDown}
      tabIndex={-1}
    >
      {isNumeric ? renderNumberKeyframes() : renderFlatKeyframes()}
    </svg>
  )
}

const movePoint = (point: Point, movement: Point | false | undefined): Point =>
  movement ? { x: point.x + movement.x, y: point.y + movement.y } : point

const buildTransition = (from: Keyframe, to: Keyframe, begin: Point, end: Point): Transition => {
  const toPoint = ([x, y]: [number, number]): Point => ({
    x: (end.x - begin.x) * x + begin.x,
    y: (end.y - begin.y) * y + begin.y,
  })
  const [outX, outY] = from.easeOutParam
  const [inX, inY] = to.easeInParam

  return {
    begin,
    end,
    controls: { easeOut: toPoint(from.easeOutParam), easeIn: toPoint(to.easeInParam) },
    // Controls on a keyframe can't be grabbed, so their handles are put on the straight line to the other keyframe
    easeOutHandle: toPoint(outX === 0 && outY === 0 ? [1 / 3, 1 / 3] : from.easeOutParam),
    easeInHandle: toPoint(inX === 1 && inY === 1 ? [2 / 3, 2 / 3] : to.easeInParam),
  }
}

/** Range of values including the handles, which can go past the values of keyframes */
const calcValueRange = (keyframes: readonly Keyframe[]) => {
  const values = keyframes.flatMap((keyframe, idx) => {
    const from = keyframe.value as number
    const next = keyframes.at(idx + 1)
    if (!next) return [from]

    const difference = (next.value as number) - from
    return [from, from + difference * keyframe.easeOutParam[1], from + difference * next.easeInParam[1]]
  })
  const min = Math.min(...values)
  const max = Math.max(...values)

  // Keep flat curves on the center
  return min === max ? { min: min - 1, max: max + 1 } : { min, max }
}
