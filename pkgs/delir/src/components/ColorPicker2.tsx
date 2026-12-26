import { Slider as BUISlider } from '@base-ui/react/slider'
import { type Color, type HSVColor, hsvToRgb, type RGBColor, rgbToHsv } from '@/utils/color'
import { Check, Copy, Pipette } from 'lucide-react'
import { createContext, memo, useContext, useEffect, useRef, useState } from 'react'
import { tv } from 'tailwind-variants'
import { Input } from '@/components/Input'
import { useEventCallback } from '@/utils/hooks'
import { twm } from '@/utils/tailwind'

// ─── Styles ─────────────────────────────────────────────────────────────────

const sliderStyles = tv({
  slots: {
    root: 'relative flex items-center',
    track: 'w-full rounded-full',
    thumb: 'block size-4 cursor-pointer rounded-full border-2 border-foreground shadow-md',
  },
  variants: {
    size: {
      sm: { root: 'h-2.5', track: 'h-2.5', thumb: 'size-3' },
      md: { root: 'h-3', track: 'h-3', thumb: 'size-4' },
      // The track stays slim; the row around it is what a finger has to
      // land on, so that is what grows.
      lg: { root: 'h-11', track: 'h-3', thumb: 'size-6' },
    },
  },
  defaultVariants: {
    size: 'md',
  },
})

const saturationStyles = tv({
  base: ['relative w-full cursor-crosshair select-none rounded-t-lg'],
  variants: {
    height: {
      sm: 'h-32',
      md: 'h-40',
      lg: 'h-48',
    },
  },
  defaultVariants: {
    height: 'md',
  },
})

const saturationPointerStyles = tv({
  base: [
    'pointer-events-none absolute size-4',
    '-translate-x-1/2 -translate-y-1/2',
    'rounded-full border-2 border-foreground shadow-md',
  ],
})

const eyeDropperStyles = tv({
  base: [
    'inline-flex items-center justify-center rounded-md p-1.5',
    'text-muted-foreground',
    'hover:bg-accent hover:text-accent-foreground',
  ],
})

const channelInputStyles = tv({
  slots: {
    input: [
      'w-10 rounded border border-border bg-background',
      'px-1 py-0.5 text-xs text-center font-mono text-foreground',
      '[appearance:textfield]',
      '[&::-webkit-inner-spin-button]:appearance-none',
      '[&::-webkit-outer-spin-button]:appearance-none',
    ],
    label: 'type-label text-muted-foreground text-center',
  },
})

// ─── HSVA type ──────────────────────────────────────────────────────────────

interface HSVA {
  h: number
  s: number
  v: number
  a: number
}

function colorToHsva(c: Color, hueMemoryH: number): HSVA {
  if (c.type === 'hsv') {
    const effectiveH = c.s === 0 || c.v === 0 ? hueMemoryH : c.h
    return { h: effectiveH, s: c.s, v: c.v, a: c.a }
  }
  const [h, s, v] = rgbToHsv(c.r, c.g, c.b)
  const effectiveH = s === 0 || v === 0 ? hueMemoryH : h
  return { h: effectiveH, s, v, a: c.a }
}

// EyeDropper API type (not yet in all TS libs)
declare global {
  interface Window {
    EyeDropper?: {
      new (): { open(): Promise<{ sRGBHex: string }> }
    }
  }
}

// ─── Context ────────────────────────────────────────────────────────────────

interface ColorPickerCtx {
  hsva: HSVA
  setHsva: (hsva: HSVA) => void
  mode: 'rgba' | 'hsva'
  onColorChange: (color: Color) => void
  disabled: boolean
  touch: boolean
}

const Ctx = createContext<ColorPickerCtx | null>(null)

function useColorPickerCtx(): ColorPickerCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('ColorPicker2 sub-components must be used inside ColorPicker2.Root')
  return ctx
}

// ─── Root ───────────────────────────────────────────────────────────────────

function Root({
  color,
  onColorChange,
  disabled = false,
  touch = false,
  children,
}: {
  color: Color
  onColorChange: (color: Color) => void
  disabled?: boolean
  /**
   * Size the controls for a fingertip and stop drags from scrolling the page.
   * Off by default: on a pointer device the roomier layout only wastes space.
   */
  touch?: boolean
  children: React.ReactNode
}) {
  const mode = color.type === 'hsv' ? 'hsva' : 'rgba'

  const hueMemory = useRef(0)
  const suppressSync = useRef(false)

  const [hsva, setHsvaRaw] = useState<HSVA>(() => {
    const initial = colorToHsva(color, 0)
    hueMemory.current = initial.h
    return initial
  })

  const onColorChangeRef = useRef(onColorChange)
  onColorChangeRef.current = onColorChange

  const setHsva = useEventCallback((next: HSVA) => {
    if (next.s > 0 && next.v > 0) {
      hueMemory.current = next.h
    }
    setHsvaRaw(next)

    const [r, g, b] = hsvToRgb(next.h, next.s, next.v)
    suppressSync.current = true

    if (mode === 'hsva') {
      onColorChangeRef.current({
        type: 'hsv',
        h: next.h,
        s: next.s,
        v: next.v,
        a: next.a,
      } satisfies HSVColor)
    } else {
      onColorChangeRef.current({
        type: 'rgb',
        r,
        g,
        b,
        a: next.a,
      } satisfies RGBColor)
    }
  })

  const onColorChangeMemo = useEventCallback(onColorChange)

  // Sync external color prop changes into internal HSVA
  useEffect(() => {
    if (suppressSync.current) {
      suppressSync.current = false
      return
    }
    const next = colorToHsva(color, hueMemory.current)
    setHsvaRaw(next)
    if (next.s > 0 && next.v > 0) {
      hueMemory.current = next.h
    }
  }, [
    color.type === 'rgb' ? color.r : color.h,
    color.type === 'rgb' ? color.g : color.s,
    color.type === 'rgb' ? color.b : color.v,
    color.a,
  ])

  return (
    <Ctx.Provider
      value={{
        hsva,
        setHsva,
        mode,
        onColorChange: onColorChangeMemo,
        disabled,
        touch,
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

// ─── Saturation ─────────────────────────────────────────────────────────────

const Saturation = memo(function Saturation({ className }: { className?: string }) {
  const { hsva, setHsva, disabled, touch } = useColorPickerCtx()
  const containerRef = useRef<HTMLDivElement>(null)

  const updateFromPointer = useEventCallback((e: PointerEvent | React.PointerEvent) => {
    if (disabled) return
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const s = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    const v = Math.min(1, Math.max(0, 1 - (e.clientY - rect.top) / rect.height))
    setHsva({ ...hsva, s, v })
  })

  const handlePointerDown = useEventCallback((e: React.PointerEvent) => {
    if (disabled) return
    e.preventDefault()
    updateFromPointer(e)

    const onMove = (ev: PointerEvent) => updateFromPointer(ev)
    const onUp = () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
    }
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
  })

  const hueColor = `hsl(${hsva.h * 360}, 100%, 50%)`

  return (
    <div
      ref={containerRef}
      // Without touch-action:none a drag across this square is claimed by the
      // scroller above it, and the colour never moves.
      className={twm(saturationStyles({ className }), touch && 'touch-none')}
      style={{
        background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueColor})`,
        opacity: disabled ? 0.4 : undefined,
        pointerEvents: disabled ? 'none' : undefined,
      }}
      onPointerDown={handlePointerDown}
    >
      <div
        className={saturationPointerStyles()}
        style={{
          left: `${hsva.s * 100}%`,
          top: `${(1 - hsva.v) * 100}%`,
        }}
      />
    </div>
  )
})

// ─── Hue ────────────────────────────────────────────────────────────────────

const HUE_GRADIENT = 'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)'

const Hue = memo(function Hue() {
  const { hsva, setHsva, disabled, touch } = useColorPickerCtx()
  const styles = sliderStyles({ size: touch ? 'lg' : 'md' })
  const inputStyles = channelInputStyles()

  const handleChange = useEventCallback((v: number | number[]) => {
    const val = Array.isArray(v) ? v[0] : v
    setHsva({ ...hsva, h: val })
  })

  const handleInput = useEventCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const n = Number.parseFloat(e.target.value)
    if (Number.isNaN(n)) return
    setHsva({ ...hsva, h: Math.min(1, Math.max(0, n / 360)) })
  })

  return (
    <div className="flex items-center gap-2">
      <BUISlider.Root
        className="flex-1"
        value={hsva.h}
        onValueChange={handleChange}
        min={0}
        max={1}
        step={0.001}
        disabled={disabled}
      >
        <BUISlider.Control className={styles.root()} style={{ opacity: disabled ? 0.4 : undefined }}>
          <BUISlider.Track className={styles.track()} style={{ background: HUE_GRADIENT }}>
            <BUISlider.Thumb className={styles.thumb()} />
          </BUISlider.Track>
        </BUISlider.Control>
      </BUISlider.Root>
      <input
        type="number"
        value={Math.round(hsva.h * 360)}
        min={0}
        max={360}
        step={1}
        onChange={handleInput}
        className={inputStyles.input()}
        disabled={disabled}
      />
    </div>
  )
})

// ─── Alpha ──────────────────────────────────────────────────────────────────

const CHECKER_BG = 'repeating-conic-gradient(#808080 0% 25%, transparent 0% 50%) 50% / 8px 8px'

const Alpha = memo(function Alpha() {
  const { hsva, setHsva, disabled, touch } = useColorPickerCtx()
  const styles = sliderStyles({ size: touch ? 'lg' : 'md' })
  const inputStyles = channelInputStyles()

  const handleChange = useEventCallback((v: number | number[]) => {
    const val = Array.isArray(v) ? v[0] : v
    setHsva({ ...hsva, a: val })
  })

  const handleInput = useEventCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const n = Number.parseFloat(e.target.value)
    if (Number.isNaN(n)) return
    setHsva({ ...hsva, a: Math.min(1, Math.max(0, n / 100)) })
  })

  const [r, g, b] = hsvToRgb(hsva.h, hsva.s, hsva.v)
  const opaqueColor = `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`

  return (
    <div className="flex items-center gap-2">
      <BUISlider.Root
        className="flex-1"
        value={hsva.a}
        onValueChange={handleChange}
        min={0}
        max={1}
        step={0.001}
        disabled={disabled}
      >
        <BUISlider.Control className={styles.root()} style={{ opacity: disabled ? 0.4 : undefined }}>
          <BUISlider.Track
            className={styles.track()}
            style={{
              background: `linear-gradient(to right, transparent, ${opaqueColor}), ${CHECKER_BG}`,
            }}
          >
            <BUISlider.Thumb className={styles.thumb()} />
          </BUISlider.Track>
        </BUISlider.Control>
      </BUISlider.Root>
      <input
        type="number"
        value={Math.round(hsva.a * 100)}
        min={0}
        max={100}
        step={1}
        onChange={handleInput}
        className={inputStyles.input()}
        disabled={disabled}
      />
    </div>
  )
})

// ─── EyeDropper ─────────────────────────────────────────────────────────────

const EyeDropper = memo(function EyeDropper({ className }: { className?: string }) {
  const { setHsva, hsva } = useColorPickerCtx()

  const supported = typeof window !== 'undefined' && window.EyeDropper != null

  const handleClick = useEventCallback(async () => {
    if (!window.EyeDropper) return
    try {
      const dropper = new window.EyeDropper()
      const result = await dropper.open()
      const rgb = hexToRgb(result.sRGBHex)
      if (!rgb) return
      const [h, s, v] = rgbToHsv(rgb[0], rgb[1], rgb[2])
      setHsva({ h: s === 0 || v === 0 ? hsva.h : h, s, v, a: hsva.a })
    } catch {
      // User cancelled
    }
  })

  if (!supported) return null

  return (
    <button type="button" className={twm(eyeDropperStyles(), className)} onClick={handleClick}>
      <Pipette className="size-4" />
    </button>
  )
})

// ─── HexInput ───────────────────────────────────────────────────────────────

const HexInput = memo(function HexInput() {
  const { hsva, setHsva } = useColorPickerCtx()
  const [r, g, b] = hsvToRgb(hsva.h, hsva.s, hsva.v)
  const hex = rgbToHex(r, g, b)

  const [text, setText] = useState(hex)
  const [copied, setCopied] = useState(false)
  const internalChange = useRef(false)

  useEffect(() => {
    if (internalChange.current) {
      internalChange.current = false
      return
    }
    setText(hex)
  }, [hex])

  const handleChange = useEventCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setText(val)
    const parsed = hexToRgb(val)
    if (parsed) {
      internalChange.current = true
      const [h, s, v] = rgbToHsv(parsed[0], parsed[1], parsed[2])
      setHsva({ h: s === 0 || v === 0 ? hsva.h : h, s, v, a: hsva.a })
    }
  })

  const handleFocus = useEventCallback((e: React.FocusEvent<HTMLInputElement>) => {
    e.currentTarget.select()
  })

  const handleBlur = useEventCallback(() => {
    setText(hex)
  })

  const handleCopy = useEventCallback(async () => {
    await navigator.clipboard.writeText(hex)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  })

  return (
    <div className="flex items-center gap-1">
      <Input
        $size="xs"
        value={text}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        className="w-[4.5rem] font-mono"
        spellCheck={false}
      />
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center justify-center rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  )
})

// ─── Compound export ────────────────────────────────────────────────────────

export const ColorPicker2 = {
  Root,
  Saturation,
  Hue,
  Alpha,
  EyeDropper,
  HexInput,
}

// ─── Color conversion helpers ───────────────────────────────────────────────

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

function hexToRgb(hex: string): [r: number, g: number, b: number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = Number.parseInt(m[1], 16)
  return [(n >> 16) / 255, ((n >> 8) & 0xff) / 255, (n & 0xff) / 255]
}
