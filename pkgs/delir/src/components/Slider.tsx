import { Slider as BUISlider } from '@base-ui/react/slider'
import { memo } from 'react'
import { tv, type VariantProps } from 'tailwind-variants'
import type { PropsWithNativeClassName } from './types'

export const Slider = memo(SliderRoot) as typeof SliderRoot

export namespace Slider {
  export type Props<T extends number | readonly number[]> = SliderProps<T>
}

const sliderVariants = tv({
  slots: {
    root: 'group/slider relative flex touch-none select-none data-disabled:opacity-40 data-disabled:pointer-events-none',
    control: 'flex items-center justify-center',
    track: 'relative grow rounded-full bg-foreground/30',
    indicator: 'absolute rounded-full bg-foreground/60',
    thumb: [
      'block rounded-full bg-accent shadow cursor-pointer has-focus-visible:ring-2 has-focus-visible:ring-accent/50',
      'opacity-0 transition-opacity group-hover/slider:opacity-100 group-data-dragging/slider:opacity-100 has-focus-visible:opacity-100',
    ],
  },
  variants: {
    orientation: {
      horizontal: {
        root: 'w-full items-center',
        control: 'w-full h-full',
        indicator: 'h-full left-0',
      },
      vertical: {
        root: 'w-6 flex-col items-center',
        control: 'w-full h-full flex-col',
        track: 'w-1 h-full',
        indicator: 'w-full bottom-0',
      },
    },
    $size: {
      sm: {
        root: 'h-4',
        // Half of the thumb sticks out of the track at both ends
        control: 'px-1.25',
        track: 'h-0.5',
        thumb: 'size-2.5 drop-shadow-sm drop-shadow-shadow/50',
      },
      lg: {
        root: 'h-8',
        track: 'h-2',
        thumb: 'size-4 drop-shadow-sm drop-shadow-shadow/50',
      },
    },
    animateThumb: {
      true: { thumb: 'transition-[left,transform] duration-200 ease-out' },
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
    $size: 'sm',
  },
})

type SliderProps<T extends number | readonly number[]> = PropsWithNativeClassName<
  Omit<BUISlider.Root.Props<T>, 'children'>
> & {
  orientation?: VariantProps<typeof sliderVariants>['orientation']
  $size?: VariantProps<typeof sliderVariants>['$size']
  value?: T
  hideThumb?: boolean
  /** Animate the thumb's position with a CSS transition (for programmatic snap-back, not live dragging) */
  animateThumb?: boolean
}

function SliderRoot<T extends number | readonly number[]>({
  className,
  orientation = 'horizontal',
  $size = 'sm',
  value,
  hideThumb,
  animateThumb,
  ...props
}: SliderProps<T>) {
  const styles = sliderVariants({ orientation, $size, animateThumb })
  // Range sliders (array values) need one thumb per value
  const resolvedValue = value ?? props.defaultValue
  const thumbCount = Array.isArray(resolvedValue) ? resolvedValue.length : 1

  return (
    <BUISlider.Root<T> className={styles.root({ className })} orientation={orientation} value={value} {...props}>
      <BUISlider.Control className={styles.control()}>
        <BUISlider.Track className={styles.track()}>
          <BUISlider.Indicator className={styles.indicator()} />
          {!hideThumb &&
            Array.from({ length: thumbCount }, (_, index) => (
              <BUISlider.Thumb
                key={index}
                className={styles.thumb()}
                aria-label={props['aria-label']}
                aria-labelledby={props['aria-labelledby']}
              />
            ))}
        </BUISlider.Track>
      </BUISlider.Control>
    </BUISlider.Root>
  )
}
