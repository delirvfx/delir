import { useMemo, useState } from 'react'
import { useEventCallback } from '@/utils/hooks'

export interface Snapping {
  /** Snapping is suspended while the command key is held */
  isEnabled: (event: { metaKey: boolean; ctrlKey: boolean }) => boolean
  /** Show the guide on the frame. Null hides it. */
  showGuide: (frame: number | null) => void
}

export const useSnapping = (enabled: boolean) => {
  const [snappedFrame, setSnappedFrame] = useState<number | null>(null)
  const isEnabled: Snapping['isEnabled'] = useEventCallback(({ metaKey, ctrlKey }) => enabled && !metaKey && !ctrlKey)

  const snapping: Snapping = useMemo(() => ({ isEnabled, showGuide: setSnappedFrame }), [isEnabled])
  return { snapping, snappedFrame }
}
