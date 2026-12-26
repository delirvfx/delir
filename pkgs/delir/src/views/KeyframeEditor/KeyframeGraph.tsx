import type { AnyParameterTypeDescriptor, Keyframe, KeyframeId, RGB, RGBA, TimelineView } from '@delirvfx/core2'
import { type KeyboardEvent, type MouseEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { toCssColor } from '@/components/PropertyInput/toCssColor'
import { delir } from '@/domain/delir'
import { useTrack } from '@/hooks/useTrack'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'
import {
  type BezierPoints,
  buildBouncePath,
  type HandleType,
  moveHandle,
  type Point,
  toHandlePosition,
} from './keyframeCurve'

interface KeyframeDrag {
  keyframeId: KeyframeId
  initialX: number
  /** null until the pointer moves, to tell a click from a drag */
  movementX: number | null
}

interface HandleDrag {
  type: HandleType
  /** Keyframe that the transition begins from */
  keyframeId: KeyframeId
  initialPosition: Point
  movement: Point
}

const HANDLE_RADIUS = 2.5
const KEYFRAME_SIZE = 8
const NO_MOVEMENT: Point = { x: 0, y: 0 }

/** Graph to edit the keyframes of a parameter */
export const KeyframeGraph = ({
  width,
  height,
  scrollLeft,
  view,
  placedFrame,
  ownerId,
  descriptor,
}: {
  width: number
  height: number
  scrollLeft: number
  view: TimelineView
  /** Where the clip having the parameter is placed */
  placedFrame: number
  /** Clip or effect that has the parameter */
  ownerId: string
  descriptor: AnyParameterTypeDescriptor
}) => {
  const keyframes = useTrack(ownerId, descriptor.paramName)
  const [activeKeyframeId, setActiveKeyframeId] = useState<KeyframeId | null>(null)
  const [keyframeDrag, setKeyframeDrag] = useState<KeyframeDrag | null>(null)
  const [handleDrag, setHandleDrag] = useState<HandleDrag | null>(null)

  const frameToX = (frameOnClip: number) => delir.timeline.framesToPixels(view, placedFrame + frameOnClip) - scrollLeft

  const valueToY = createValueScale(keyframes, height)

  const toPoint = (frameOnClip: number, value: number): Point => ({ x: frameToX(frameOnClip), y: valueToY(value) })

  const toKeyframePoint = ({ frameOnClip, value }: Keyframe) => toPoint(frameOnClip, value as number)

  /** Control points including the movement by dragging, or null when the curve has no handles */
  const getBezierPoints = ({ id, curve }: Keyframe, begin: Point, end: Point): BezierPoints | null => {
    if (curve.type !== 'bezier') return null
    if (handleDrag?.keyframeId !== id) return curve.points
    return moveHandle(curve.points, handleDrag.type, handleDrag.movement, begin, end)
  }

  const handleMouseMove = useEventCallback((e: MouseEvent<SVGElement>) => {
    // Flushed synchronously because the following mouseup has to read the last movement
    flushSync(() => {
      if (keyframeDrag) {
        setKeyframeDrag({ ...keyframeDrag, movementX: e.screenX - keyframeDrag.initialX })
      } else if (handleDrag) {
        const { initialPosition } = handleDrag
        setHandleDrag({
          ...handleDrag,
          movement: { x: e.screenX - initialPosition.x, y: e.screenY - initialPosition.y },
        })
      }
    })
  })

  const commitKeyframeDrag = ({ keyframeId, movementX }: KeyframeDrag) => {
    const keyframe = keyframes.find(({ id }) => id === keyframeId)
    if (!keyframe || movementX == null) return

    const movedFrames = delir.timeline.pixelsToFrames(view, movementX)
    delir.commands.keyframes.update(keyframeId, { frameOnClip: keyframe.frameOnClip + movedFrames })
  }

  const commitHandleDrag = ({ keyframeId }: HandleDrag) => {
    const index = keyframes.findIndex(({ id }) => id === keyframeId)
    const nextKeyframe = keyframes.at(index + 1)
    if (index === -1 || !nextKeyframe) return

    const keyframe = keyframes[index]
    const points = getBezierPoints(keyframe, toKeyframePoint(keyframe), toKeyframePoint(nextKeyframe))
    if (points) delir.commands.keyframes.update(keyframeId, { curve: { type: 'bezier', points } })
  }

  const handleMouseUp = useEventCallback((e: MouseEvent<SVGElement>) => {
    e.preventDefault()
    e.stopPropagation()

    if (keyframeDrag) commitKeyframeDrag(keyframeDrag)
    else if (handleDrag) commitHandleDrag(handleDrag)

    setKeyframeDrag(null)
    setHandleDrag(null)
  })

  const handleKeyDown = useEventCallback((e: KeyboardEvent<SVGElement>) => {
    if (e.key !== 'Delete' && e.key !== 'Backspace') return
    // The active one may have been removed, or belong to the parameter shown before
    const keyframe = keyframes.find(({ id }) => id === activeKeyframeId)
    if (keyframe) delir.commands.keyframes.remove(keyframe.id)
  })

  const renderKeyframe = (keyframe: Keyframe, { x, y }: Point, fill?: string) => {
    const movementX = keyframeDrag?.keyframeId === keyframe.id ? (keyframeDrag.movementX ?? 0) : 0

    return (
      <g
        transform={`translate(${x + movementX - KEYFRAME_SIZE / 2} ${y})`}
        onDoubleClick={() => delir.preview.seek(placedFrame + keyframe.frameOnClip)}
        onMouseDown={(e) => {
          setActiveKeyframeId(keyframe.id)
          setKeyframeDrag({ keyframeId: keyframe.id, initialX: e.screenX, movementX: null })
        }}
      >
        <rect
          className={twm(
            'origin-[4px_4px] rotate-45 fill-foreground transition-[fill] duration-200',
            keyframe.id === activeKeyframeId && 'fill-keyframe-active',
            fill && 'stroke-foreground',
          )}
          width={KEYFRAME_SIZE}
          height={KEYFRAME_SIZE}
          style={{ fill }}
        />
      </g>
    )
  }

  const renderHandle = (type: HandleType, keyframeId: KeyframeId, { x, y }: Point) => (
    <circle
      cx={x}
      cy={y}
      className="fill-keyframe-handle"
      r={HANDLE_RADIUS}
      onMouseDown={(e) =>
        setHandleDrag({
          type,
          keyframeId,
          initialPosition: { x: e.screenX, y: e.screenY },
          movement: NO_MOVEMENT,
        })
      }
    />
  )

  const renderNumberKeyframe = (keyframe: Keyframe, nextKeyframe: Keyframe | undefined) => {
    const begin = toKeyframePoint(keyframe)
    const diamond = renderKeyframe(keyframe, { x: begin.x, y: begin.y - KEYFRAME_SIZE / 2 })
    if (!nextKeyframe) return <g key={keyframe.id}>{diamond}</g>

    const end = toKeyframePoint(nextKeyframe)
    const points = getBezierPoints(keyframe, begin, end)

    if (!points) {
      const path =
        keyframe.curve.type === 'hold'
          ? `M ${begin.x} ${begin.y} H ${end.x} V ${end.y}`
          : buildBouncePath(descriptor, keyframe, nextKeyframe, toPoint)
      return (
        <g key={keyframe.id}>
          <path className="stroke-foreground" fill="none" strokeWidth="1" d={path} />
          {diamond}
        </g>
      )
    }

    const [x1, y1, x2, y2] = points
    const beginHandle = toHandlePosition(x1, y1, begin, end)
    const endHandle = toHandlePosition(x2, y2, begin, end)

    return (
      <g key={keyframe.id}>
        <path
          className="stroke-foreground"
          fill="none"
          strokeWidth="1"
          d={`M ${begin.x} ${begin.y} C ${beginHandle.x} ${beginHandle.y} ${endHandle.x} ${endHandle.y} ${end.x} ${end.y}`}
        />
        <path
          className="stroke-foreground/20"
          strokeWidth="1"
          d={`M ${begin.x} ${begin.y} L ${beginHandle.x} ${beginHandle.y}`}
        />
        <path
          className="stroke-foreground/20"
          strokeWidth="1"
          d={`M ${end.x} ${end.y} L ${endHandle.x} ${endHandle.y}`}
        />
        {diamond}
        {renderHandle('end', keyframe.id, endHandle)}
        {renderHandle('begin', keyframe.id, beginHandle)}
      </g>
    )
  }

  /** Keyframes whose values have no scale, placed on the center line */
  const renderFlatKeyframes = (getFill?: (keyframe: Keyframe) => string) =>
    keyframes.map((keyframe, idx) => {
      const x = frameToX(keyframe.frameOnClip)
      const nextKeyframe = keyframes.at(idx + 1)
      const lineY = height / 2 + KEYFRAME_SIZE / 2

      return (
        <g key={keyframe.id}>
          {nextKeyframe && (
            <path
              className="stroke-foreground"
              fill="none"
              strokeWidth="1"
              d={`M ${x + 4} ${lineY} L ${frameToX(nextKeyframe.frameOnClip) - 4} ${lineY}`}
            />
          )}
          {renderKeyframe(keyframe, { x, y: height / 2 }, getFill?.(keyframe))}
        </g>
      )
    })

  const renderKeyframes = () => {
    if (!descriptor.animatable) return null

    switch (descriptor.type) {
      case 'COLOR_RGB':
      case 'COLOR_RGBA':
        return renderFlatKeyframes(({ value }) => toCssColor(value as RGB | RGBA))
      case 'FLOAT':
      case 'NUMBER':
        // Reversed to draw former keyframes in front of the transitions to them
        return keyframes.map((keyframe, idx) => renderNumberKeyframe(keyframe, keyframes.at(idx + 1))).reverse()
      case 'STRING':
        return renderFlatKeyframes()
      default:
        return null
    }
  }

  return (
    <svg
      className="absolute inset-0 outline-none"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onKeyDown={handleKeyDown}
      tabIndex={-1}
    >
      {renderKeyframes()}
    </svg>
  )
}

/** Fit the values of all keyframes into the height */
const createValueScale = (keyframes: readonly Keyframe[], height: number) => {
  const values = keyframes.map(({ value }) => value as number)
  const minValue = Math.min(...values) - 10
  const valueRange = Math.max(...values) + 10 - minValue
  return (value: number) => height - height * ((value - minValue) / valueRange)
}
