import type { RGB } from '@delirvfx/core2/document'
import { toCssColor } from '@/components/PropertyInput/toCssColor'

const MAX_WIDTH = 152
const MAX_HEIGHT = 100
/** Ratios of larger numbers, such as 683:384, tell nothing */
const MAX_RATIO_TERM = 99

/** Shape and background of the frame, drawn small */
export const FramePreview = ({
  width,
  height,
  backgroundColor,
}: {
  width: number
  height: number
  backgroundColor: RGB
}) => {
  const isValid = width > 0 && height > 0
  const scale = isValid ? Math.min(MAX_WIDTH / width, MAX_HEIGHT / height) : 0
  const divisor = isValid ? calcGreatestCommonDivisor(width, height) : 1
  const ratio = [width / divisor, height / divisor]

  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-md bg-background-dark p-3">
      <div className="flex items-center justify-center" style={{ width: MAX_WIDTH, height: MAX_HEIGHT }}>
        <div
          className="min-h-px min-w-px"
          style={{ width: width * scale, height: height * scale, backgroundColor: toCssColor(backgroundColor) }}
        />
      </div>
      <span className="type-label h-4 text-muted-foreground tabular-nums">
        {isValid && ratio.every((term) => term <= MAX_RATIO_TERM) && ratio.join(':')}
      </span>
    </div>
  )
}

const calcGreatestCommonDivisor = (a: number, b: number): number => (b === 0 ? a : calcGreatestCommonDivisor(b, a % b))
