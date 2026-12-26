import type * as Delir from '@delirvfx/core'
import { Button } from '@/components/Button'
import { useTranslation } from '@/locales'
import { twm } from '@/utils/tailwind'
import {
  type CurvePoints,
  EASING_PRESET_NAMES,
  EASING_PRESETS,
  type EasingPresetName,
  findEasingPreset,
  getCurvePoints,
} from './easing'
import type { KeyframePatch } from './useKeyframeOperations'

/** Choose the curve between the selected keyframe and the next one */
export const EasingPresets = ({
  keyframes,
  activeKeyframeId,
  onModify,
}: {
  /** Ordered by frame */
  keyframes: readonly Delir.Entity.Keyframe[]
  activeKeyframeId: string | null
  onModify: (patches: { keyframeId: string; patch: KeyframePatch }[]) => void
}) => {
  const t = useTranslation()
  if (keyframes.length < 2)
    return <p className="text-muted-foreground/60">{t('keyframeEditor.easing.needsKeyframes')}</p>

  const activeIndex = keyframes.findIndex((keyframe) => keyframe.id === activeKeyframeId)
  if (activeIndex === -1) return <p className="text-muted-foreground/60">{t('keyframeEditor.easing.selectSection')}</p>

  // The last keyframe has no next one, so it stands for the section before it
  const startIndex = Math.min(activeIndex, keyframes.length - 2)
  const points = getCurvePoints(keyframes[startIndex], keyframes[startIndex + 1])
  const activePreset = findEasingPreset(points)

  const applyPreset = (name: EasingPresetName) => {
    const [x1, y1, x2, y2] = EASING_PRESETS[name]
    onModify([
      { keyframeId: keyframes[startIndex].id, patch: { easeOutParam: [x1, y1] } },
      { keyframeId: keyframes[startIndex + 1].id, patch: { easeInParam: [x2, y2] } },
    ])
  }

  const applyToAll = () => {
    const [x1, y1, x2, y2] = points
    onModify(
      keyframes.map((keyframe, idx) => ({
        keyframeId: keyframe.id,
        patch: {
          ...(idx < keyframes.length - 1 && { easeOutParam: [x1, y1] }),
          ...(idx > 0 && { easeInParam: [x2, y2] }),
        },
      })),
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-3 gap-1">
        {EASING_PRESET_NAMES.map((name) => (
          <button
            key={name}
            type="button"
            className={twm(
              'flex flex-col items-center gap-0.5 rounded-sm bg-background-dark px-1 py-1 text-[10px] hover:bg-muted',
              name === activePreset && 'text-keyframe-active ring-1 ring-keyframe-active',
            )}
            aria-pressed={name === activePreset}
            onClick={() => applyPreset(name)}
          >
            <CurveIcon points={EASING_PRESETS[name]} />
            <span className="w-full truncate text-center">{t(`keyframeEditor.easing.${name}`)}</span>
          </button>
        ))}
        {activePreset === null && (
          <div className="flex flex-col items-center gap-0.5 rounded-sm px-1 py-1 text-[10px] text-keyframe-active ring-1 ring-keyframe-active">
            <CurveIcon points={points} />
            <span>{t('keyframeEditor.easing.custom')}</span>
          </div>
        )}
      </div>
      {keyframes.length > 2 && (
        <Button $variant="secondary" $size="sm" className="h-6" onClick={applyToAll}>
          {t('keyframeEditor.easing.applyToAll')}
        </Button>
      )}
    </div>
  )
}

const CurveIcon = ({ points: [x1, y1, x2, y2] }: { points: CurvePoints }) => {
  const toX = (x: number) => 4 + x * 20
  // Leaves room above for curves that go past the end value
  const toY = (y: number) => 18 - y * 12

  return (
    <svg width={28} height={20} viewBox="0 0 28 20" aria-hidden>
      <path
        className="fill-none stroke-current"
        strokeWidth={1.5}
        d={`M ${toX(0)} ${toY(0)} C ${toX(x1)} ${toY(y1)} ${toX(x2)} ${toY(y2)} ${toX(1)} ${toY(1)}`}
      />
    </svg>
  )
}
