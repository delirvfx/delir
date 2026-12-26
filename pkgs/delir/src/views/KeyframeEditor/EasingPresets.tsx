import type { Keyframe, KeyframeCurve, KeyframeId } from '@delirvfx/core2/document'
import { Button } from '@/components/Button'
import { delir } from '@/domain/delir'
import { useTranslation } from '@/locales'
import { twm } from '@/utils/tailwind'
import { EASING_PRESET_NAMES, EASING_PRESETS, findEasingPreset } from './easing'
import { buildCurvePath } from './keyframeCurve'

/** Choose the curve between the selected keyframe and the next one */
export const EasingPresets = ({
  keyframes,
  activeKeyframeId,
}: {
  /** Ordered by frame */
  keyframes: readonly Keyframe[]
  activeKeyframeId: KeyframeId | null
}) => {
  const t = useTranslation()
  if (keyframes.length < 2)
    return <p className="text-muted-foreground/60">{t('keyframeEditor.easing.needsKeyframes')}</p>

  const activeIndex = keyframes.findIndex((keyframe) => keyframe.id === activeKeyframeId)
  if (activeIndex === -1) return <p className="text-muted-foreground/60">{t('keyframeEditor.easing.selectSection')}</p>

  // The last keyframe has no next one, so it stands for the section before it
  const { id, curve } = keyframes[Math.min(activeIndex, keyframes.length - 2)]
  const activePreset = findEasingPreset(curve)

  const applyToAll = () => {
    delir.transact(() => {
      for (const keyframe of keyframes.slice(0, -1)) delir.commands.keyframes.update(keyframe.id, { curve })
    })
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
            onClick={() => delir.commands.keyframes.update(id, { curve: EASING_PRESETS[name] })}
          >
            <CurveIcon curve={EASING_PRESETS[name]} />
            <span className="w-full truncate text-center">{t(`keyframeEditor.easing.${name}`)}</span>
          </button>
        ))}
        {activePreset === null && (
          <div className="flex flex-col items-center gap-0.5 rounded-sm px-1 py-1 text-[10px] text-keyframe-active ring-1 ring-keyframe-active">
            <CurveIcon curve={curve} />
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

/** Leaves room above for curves that go past the end value */
const ICON_BEGIN = { x: 4, y: 18 }
const ICON_END = { x: 24, y: 6 }

const CurveIcon = ({ curve }: { curve: KeyframeCurve }) => (
  <svg width={28} height={20} viewBox="0 0 28 20" aria-hidden>
    <path className="fill-none stroke-current" strokeWidth={1.5} d={buildCurvePath(curve, ICON_BEGIN, ICON_END)} />
  </svg>
)
