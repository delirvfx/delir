import type * as Delir from '@delirvfx/core'
import { useFleurContext } from '@fleur/react'
import { type KeyboardEvent, type MouseEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import * as EditorOps from '@/domain/Editor/operations'
import { useEventCallback } from '@/utils/hooks'
import type { SpreadType } from '@/utils/Spread'
import TimePixelConversion from '@/utils/TimePixelConversion'
import { twm } from '@/utils/tailwind'

type Keyframe = Delir.Entity.Keyframe

export interface KeyframePatch {
  value?: Delir.Entity.KeyframeValueTypes
  easeInParam?: [number, number]
  easeOutParam?: [number, number]
  frameOnClip?: number
}

interface Point {
  x: number
  y: number
}

/** Curve from a keyframe to the next one, controlled by handles */
interface Transition {
  end: Point
  easeOutHandle: Point
  easeInHandle: Point
}

interface KeyframeDrag {
  keyframeId: string
  initialX: number
  /** null until the pointer moves, to tell a click from a drag */
  movementX: number | null
}

interface EasingDrag {
  type: 'ease-in' | 'ease-out'
  /** Keyframe that the transition begins from */
  keyframeId: string
  initialPosition: Point
  movement: Point
}

const EASING_HANDLE_RADIUS = 2.5
const KEYFRAME_SIZE = 8
const NO_MOVEMENT: Point = { x: 0, y: 0 }

export const KeyframeGraph = ({
  width,
  height,
  scrollLeft,
  composition,
  parentClip,
  descriptor,
  keyframes,
  pxPerSec,
  scale,
  onRemoveKeyframe,
  onModifyKeyframe,
}: {
  width: number
  height: number
  scrollLeft: number
  composition: SpreadType<Delir.Entity.Composition>
  parentClip: SpreadType<Delir.Entity.Clip>
  descriptor: Delir.AnyParameterTypeDescriptor
  keyframes: ReadonlyArray<Keyframe>
  pxPerSec: number
  scale: number
  onRemoveKeyframe: (keyframeId: string) => void
  onModifyKeyframe: (frameOnClip: number, patch: KeyframePatch) => void
}) => {
  const { executeOperation } = useFleurContext()
  const [activeKeyframeId, setActiveKeyframeId] = useState<string | null>(null)
  const [keyframeDrag, setKeyframeDrag] = useState<KeyframeDrag | null>(null)
  const [easingDrag, setEasingDrag] = useState<EasingDrag | null>(null)

  const { framerate } = composition
  const orderedKeyframes = keyframes.toSorted((a, b) => a.frameOnClip - b.frameOnClip)

  const frameToPx = (frame: number) =>
    TimePixelConversion.framesToPixel({ pxPerSec, framerate, durationFrames: frame, scale })

  const frameToX = (frameOnClip: number) => frameToPx(parentClip.placedFrame) + frameToPx(frameOnClip) - scrollLeft

  const numberPoints =
    descriptor.type === 'NUMBER' || descriptor.type === 'FLOAT'
      ? buildNumberPoints(orderedKeyframes, height, frameToX)
      : []

  const handleMouseMove = useEventCallback((e: MouseEvent<SVGElement>) => {
    // Flushed synchronously because the following mouseup has to read the last movement
    flushSync(() => {
      if (keyframeDrag) {
        setKeyframeDrag({ ...keyframeDrag, movementX: e.screenX - keyframeDrag.initialX })
      } else if (easingDrag) {
        const { initialPosition } = easingDrag
        setEasingDrag({
          ...easingDrag,
          movement: { x: e.screenX - initialPosition.x, y: e.screenY - initialPosition.y },
        })
      }
    })
  })

  const commitKeyframeDrag = ({ keyframeId, movementX }: KeyframeDrag) => {
    const keyframe = keyframes.find((kf) => kf.id === keyframeId)
    if (!keyframe || movementX == null) return

    onModifyKeyframe(keyframe.frameOnClip, {
      frameOnClip:
        keyframe.frameOnClip + TimePixelConversion.pixelToFrames({ pxPerSec, framerate, pixel: movementX, scale }),
    })
  }

  const commitEasingDrag = ({ type, keyframeId, movement }: EasingDrag) => {
    const index = orderedKeyframes.findIndex((kf) => kf.id === keyframeId)
    const { begin, transition } = numberPoints[index] ?? {}
    if (!begin || !transition) return

    const handle = type === 'ease-in' ? transition.easeInHandle : transition.easeOutHandle
    const rect = { width: transition.end.x - begin.x, height: transition.end.y - begin.y }
    const easeParam: [number, number] = [
      (handle.x + movement.x - begin.x) / rect.width,
      // guard from division by 0
      rect.height === 0 ? 0 : (handle.y + movement.y - begin.y) / rect.height,
    ]

    if (type === 'ease-in') {
      onModifyKeyframe(orderedKeyframes[index + 1].frameOnClip, { easeInParam: easeParam })
    } else {
      onModifyKeyframe(orderedKeyframes[index].frameOnClip, { easeOutParam: easeParam })
    }
  }

  const handleMouseUp = useEventCallback((e: MouseEvent<SVGElement>) => {
    e.preventDefault()
    e.stopPropagation()

    if (keyframeDrag) commitKeyframeDrag(keyframeDrag)
    else if (easingDrag) commitEasingDrag(easingDrag)

    setKeyframeDrag(null)
    setEasingDrag(null)
  })

  const handleKeyDown = useEventCallback((e: KeyboardEvent<SVGElement>) => {
    if ((e.key === 'Delete' || e.key === 'Backspace') && activeKeyframeId) onRemoveKeyframe(activeKeyframeId)
  })

  const beginEasingDrag = (type: EasingDrag['type'], keyframeId: string, e: MouseEvent) => {
    setEasingDrag({ type, keyframeId, initialPosition: { x: e.screenX, y: e.screenY }, movement: NO_MOVEMENT })
  }

  const renderKeyframe = (keyframe: Keyframe, { x, y }: Point, fill?: string) => {
    const movementX = keyframeDrag?.keyframeId === keyframe.id ? (keyframeDrag.movementX ?? 0) : 0

    return (
      <g
        transform={`translate(${x + movementX - KEYFRAME_SIZE / 2} ${y})`}
        onDoubleClick={() =>
          executeOperation(EditorOps.seekPreviewFrame, { frame: parentClip.placedFrame + keyframe.frameOnClip })
        }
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

  const renderNumberKeyframes = () =>
    numberPoints
      .map(({ keyframe, begin, transition }) => {
        const keyframePosition = { x: begin.x, y: begin.y - KEYFRAME_SIZE / 2 }
        if (!transition) return <g key={keyframe.id}>{renderKeyframe(keyframe, keyframePosition)}</g>

        const { end } = transition
        const activeDrag = easingDrag?.keyframeId === keyframe.id ? easingDrag : null
        const easeOut = movePoint(transition.easeOutHandle, activeDrag?.type === 'ease-out' && activeDrag.movement)
        const easeIn = movePoint(transition.easeInHandle, activeDrag?.type === 'ease-in' && activeDrag.movement)

        return (
          <g key={keyframe.id}>
            <path
              className="stroke-foreground"
              fill="none"
              strokeWidth="1"
              d={`M ${begin.x} ${begin.y} C ${easeOut.x} ${easeOut.y} ${easeIn.x} ${easeIn.y} ${end.x} ${end.y}`}
            />
            <path
              className="stroke-foreground/20"
              strokeWidth="1"
              d={`M ${begin.x} ${begin.y} L ${easeOut.x} ${easeOut.y}`}
            />
            <path
              className="stroke-foreground/20"
              strokeWidth="1"
              d={`M ${end.x} ${end.y} L ${easeIn.x} ${easeIn.y}`}
            />
            {renderKeyframe(keyframe, keyframePosition)}
            <circle
              cx={easeIn.x}
              cy={easeIn.y}
              className="fill-keyframe-handle"
              r={EASING_HANDLE_RADIUS}
              onMouseDown={(e) => beginEasingDrag('ease-in', keyframe.id, e)}
            />
            <circle
              cx={easeOut.x}
              cy={easeOut.y}
              className="fill-keyframe-handle"
              r={EASING_HANDLE_RADIUS}
              onMouseDown={(e) => beginEasingDrag('ease-out', keyframe.id, e)}
            />
          </g>
        )
      })
      .reverse()

  /** Keyframes whose values have no scale, placed on the center line */
  const renderFlatKeyframes = (getFill?: (keyframe: Keyframe) => string) =>
    orderedKeyframes.map((keyframe, idx) => {
      const x = frameToX(keyframe.frameOnClip)
      const nextKeyframe = orderedKeyframes.at(idx + 1)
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
        return renderFlatKeyframes((keyframe) => (keyframe.value as Delir.Values.ColorRGBA).toString())
      case 'FLOAT':
      case 'NUMBER':
        return renderNumberKeyframes()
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

const movePoint = (point: Point, movement: Point | false | undefined): Point =>
  movement ? { x: point.x + movement.x, y: point.y + movement.y } : point

/** Calculate positions of keyframes and their easing handles on the graph */
const buildNumberPoints = (
  orderedKeyframes: ReadonlyArray<Keyframe>,
  height: number,
  frameToX: (frameOnClip: number) => number,
): { keyframe: Keyframe; begin: Point; transition: Transition | null }[] => {
  const values = orderedKeyframes.map((kf) => kf.value as number)
  const minValue = Math.min(...values) - 10
  const valueRange = Math.max(...values) + 10 - minValue

  const toPoint = (keyframe: Keyframe): Point => ({
    x: frameToX(keyframe.frameOnClip),
    y: height - height * (((keyframe.value as number) - minValue) / valueRange),
  })

  return orderedKeyframes.map((keyframe, idx) => {
    const begin = toPoint(keyframe)
    const nextKeyframe = orderedKeyframes.at(idx + 1)
    if (!nextKeyframe) return { keyframe, begin, transition: null }

    const end = toPoint(nextKeyframe)
    const toHandle = ([x, y]: [number, number]): Point => ({
      x: (end.x - begin.x) * x + begin.x,
      y: (end.y - begin.y) * y + begin.y,
    })

    return {
      keyframe,
      begin,
      transition: {
        end,
        easeOutHandle: toHandle(keyframe.easeOutParam),
        easeInHandle: toHandle(nextKeyframe.easeInParam),
      },
    }
  })
}
