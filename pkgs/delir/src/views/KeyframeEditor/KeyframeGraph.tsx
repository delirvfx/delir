import type { ClipId, Keyframe, KeyframeId, RGB, RGBA } from '@delirvfx/core2/document'
import type { TimelineView } from '@delirvfx/core2/geometry'
import { calcValueAt } from '@delirvfx/core2/keyframe'
import { type KeyboardEvent, type MouseEvent, useState } from 'react'
import { toCssColor } from '@/components/PropertyInput/toCssColor'
import { delir } from '@/domain/delir'
import { useEntity } from '@/hooks/useEntity'
import { usePreviewFrame } from '@/hooks/usePreviewFrame'
import { trackMouseDrag } from '@/utils/mouseDrag'
import { twm } from '@/utils/tailwind'
import type { Snapping } from '../Timeline/useSnapping'
import {
  type BezierPoints,
  buildCurvePath,
  type HandleType,
  moveHandle,
  type Point,
  toGrabbablePoints,
  toHandlePosition,
} from './keyframeCurve'
import type { ParamEntry } from './params'
import { useKeyframeDrag } from './useKeyframeDrag'

interface ValueRange {
  min: number
  max: number
}

const EASING_HANDLE_RADIUS = 4
const KEYFRAME_SIZE = 8
/** Vertical space for keyframes on the edges of the graph */
const GRAPH_PADDING = 16

export const KeyframeGraph = ({
  clipId,
  param: { descriptor },
  keyframes,
  width,
  height,
  view,
  scrollLeft,
  snapping,
  activeKeyframeId,
  onSelectKeyframe,
}: {
  clipId: ClipId
  param: ParamEntry
  /** Ordered by frame */
  keyframes: readonly Keyframe[]
  width: number
  height: number
  view: TimelineView
  scrollLeft: number
  snapping: Snapping
  activeKeyframeId: KeyframeId | null
  onSelectKeyframe: (keyframeId: KeyframeId | null) => void
}) => {
  const placedFrame = useEntity('clips', clipId)?.placedFrame ?? 0
  const beginKeyframeDrag = useKeyframeDrag({ view, snapping })
  /** The range is fixed while a handle is dragged, so that the graph doesn't move under the pointer */
  const [fixedRange, setFixedRange] = useState<ValueRange | null>(null)

  const getX = ({ frameOnClip }: Keyframe) =>
    delir.timeline.framesToPixels(view, placedFrame + frameOnClip) - scrollLeft

  const isNumeric = descriptor.type === 'NUMBER' || descriptor.type === 'FLOAT'

  const handleKeyDown = (e: KeyboardEvent<SVGElement>) => {
    if ((e.key !== 'Delete' && e.key !== 'Backspace') || !activeKeyframeId) return
    delir.commands.keyframes.remove(activeKeyframeId)
    onSelectKeyframe(null)
  }

  const beginHandleDrag = (
    type: HandleType,
    keyframeId: KeyframeId,
    points: BezierPoints,
    { begin, end }: { begin: Point; end: Point },
    e: MouseEvent,
  ) => {
    if (e.button !== 0) return

    // Only the grabbed point is taken from where it is shown
    const [x1, y1, x2, y2] = toGrabbablePoints(points)
    const initial: BezierPoints = type === 'begin' ? [x1, y1, points[2], points[3]] : [points[0], points[1], x2, y2]
    const createCurve = (movement: Point) => ({
      type: 'bezier' as const,
      points: moveHandle(initial, type, movement, begin, end),
    })

    onSelectKeyframe(keyframeId)
    setFixedRange(calcValueRange(keyframes))
    trackMouseDrag(e, {
      onMove: (movement) => {
        delir.preview.setOverrides({ keyframes: [{ keyframeId, patch: { curve: createCurve(movement) } }] })
      },
      onEnd: (movement) => {
        delir.commands.keyframes.update(keyframeId, { curve: createCurve(movement) })
        delir.preview.clearOverrides()
        setFixedRange(null)
      },
      onClick: () => setFixedRange(null),
    })
  }

  const renderKeyframe = (keyframe: Keyframe, { x, y }: Point, fill?: string) => (
    <g
      transform={`translate(${x} ${y})`}
      onDoubleClick={() => delir.preview.seek(placedFrame + keyframe.frameOnClip)}
      onMouseDown={(e) => {
        onSelectKeyframe(keyframe.id)
        beginKeyframeDrag(keyframe.id, e)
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
    const { min, max } = fixedRange ?? calcValueRange(keyframes)
    const valueToY = (value: number) =>
      height - GRAPH_PADDING - ((height - GRAPH_PADDING * 2) * (value - min)) / (max - min)
    const toPoint = (keyframe: Keyframe): Point => ({ x: getX(keyframe), y: valueToY(keyframe.value as number) })

    const values = keyframes.map((keyframe) => keyframe.value as number)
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
          const { id, curve } = keyframe
          const transition = { begin: toPoint(keyframe), end: toPoint(keyframes[idx + 1]) }
          const { begin, end } = transition
          const path = buildCurvePath(curve, begin, end)
          const handles = curve.type === 'bezier' && toGrabbablePoints(curve.points)

          return (
            <g key={keyframe.id}>
              {/* Wider than the visible curve, to be easy to click */}
              <path
                className="stroke-transparent"
                fill="none"
                strokeWidth="10"
                d={path}
                onMouseDown={() => onSelectKeyframe(keyframe.id)}
              />
              <path
                className={twm(
                  'pointer-events-none stroke-foreground',
                  keyframe.id === activeKeyframeId && 'stroke-keyframe-active',
                )}
                fill="none"
                strokeWidth="1.5"
                d={path}
              />
              {handles &&
                (
                  [
                    ['end', end, handles[2], handles[3]],
                    ['begin', begin, handles[0], handles[1]],
                  ] as const
                ).map(([type, origin, rateX, rateY]) => {
                  const { x, y } = toHandlePosition(rateX, rateY, begin, end)
                  return (
                    <g key={type}>
                      <line
                        className="pointer-events-none stroke-foreground/30"
                        x1={origin.x}
                        y1={origin.y}
                        x2={x}
                        y2={y}
                      />
                      <circle
                        cx={x}
                        cy={y}
                        className="fill-keyframe-handle stroke-foreground"
                        r={EASING_HANDLE_RADIUS}
                        onMouseDown={(e) => beginHandleDrag(type, id, curve.points, transition, e)}
                        data-easing-handle={type}
                      />
                    </g>
                  )
                })}
            </g>
          )
        })}
        {keyframes.map((keyframe) => (
          <g key={keyframe.id}>{renderKeyframe(keyframe, toPoint(keyframe))}</g>
        ))}
        <CurrentValueDot
          descriptor={descriptor}
          keyframes={keyframes}
          placedFrame={placedFrame}
          view={view}
          scrollLeft={scrollLeft}
          valueToY={valueToY}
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
              ? toCssColor(keyframe.value as RGB | RGBA)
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

/** Value at the shown frame. Separated from the graph because it moves on every frame. */
const CurrentValueDot = ({
  descriptor,
  keyframes,
  placedFrame,
  view,
  scrollLeft,
  valueToY,
}: {
  descriptor: ParamEntry['descriptor']
  keyframes: readonly Keyframe[]
  placedFrame: number
  view: TimelineView
  scrollLeft: number
  valueToY: (value: number) => number
}) => {
  const frame = usePreviewFrame()

  return (
    <circle
      className="pointer-events-none fill-playhead"
      cx={delir.timeline.framesToPixels(view, frame) - scrollLeft}
      cy={valueToY(calcValueAt(descriptor, keyframes, frame - placedFrame) as number)}
      r={3}
    />
  )
}

/** Range of values including the handles, which can go past the values of keyframes */
const calcValueRange = (keyframes: readonly Keyframe[]): ValueRange => {
  const values = keyframes.flatMap((keyframe, idx) => {
    const from = keyframe.value as number
    const next = keyframes.at(idx + 1)
    if (!next || keyframe.curve.type !== 'bezier') return [from]

    const difference = (next.value as number) - from
    const [, y1, , y2] = keyframe.curve.points
    return [from, from + difference * y1, from + difference * y2]
  })
  const min = Math.min(...values)
  const max = Math.max(...values)

  // Keep flat curves on the center
  return min === max ? { min: min - 1, max: max + 1 } : { min, max }
}
