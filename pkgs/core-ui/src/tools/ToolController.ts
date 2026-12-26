import type { Point } from '@delirvfx/core2/geometry'
import type { PointerInput, Tool } from './Tool'

interface ToolControllerOptions {
  canvas: HTMLCanvasElement
  tool: Tool
  /** Tools don't receive the pointer while this returns false */
  canEdit(): boolean
  onPan(movement: Point): void
  onZoom(rate: number, point: Point): void
  /** Called after the tool received something */
  onUpdate(): void
}

const PRIMARY_BUTTON = 0
const MIDDLE_BUTTON = 1
const IS_MAC = navigator.platform.startsWith('Mac')

/** Gives inputs on the canvas to the tool */
export class ToolController {
  private readonly abortController = new AbortController()
  private pressed: 'tool' | 'pan' | null = null
  private pendingMove: PointerInput | null = null

  constructor(private readonly options: ToolControllerOptions) {
    const { canvas } = options
    const { signal } = this.abortController
    canvas.addEventListener('pointerdown', this.handlePointerDown, { signal })
    canvas.addEventListener('pointermove', this.handlePointerMove, { signal })
    canvas.addEventListener('pointerup', this.handlePointerUp, { signal })
    canvas.addEventListener('pointercancel', this.cancel, { signal })
    canvas.addEventListener('wheel', this.handleWheel, { signal, passive: false })
    window.addEventListener('keydown', this.handleKeyDown, { signal })
  }

  public destroy() {
    this.cancel()
    this.abortController.abort()
  }

  private readonly handlePointerDown = (event: PointerEvent) => {
    if (this.pressed) return
    if (event.button === MIDDLE_BUTTON) this.pressed = 'pan'
    else if (event.button === PRIMARY_BUTTON && this.options.canEdit()) this.pressed = 'tool'
    else return

    // Keep receiving the pointer even out of the canvas
    this.options.canvas.setPointerCapture(event.pointerId)
    if (this.pressed === 'pan') return
    this.options.tool.onPointerDown(toPointerInput(event))
    this.update()
  }

  private readonly handlePointerMove = (event: PointerEvent) => {
    if (this.pressed === 'pan') {
      this.options.onPan({ x: event.movementX, y: event.movementY })
      return
    }
    if (!this.options.canEdit()) return

    // The pointer moves more often than the screen is updated
    if (!this.pendingMove) requestAnimationFrame(this.flushMove)
    this.pendingMove = toPointerInput(event)
  }

  private readonly flushMove = () => {
    if (!this.pendingMove) return
    this.options.tool.onPointerMove(this.pendingMove)
    this.pendingMove = null
    this.update()
  }

  private readonly handlePointerUp = (event: PointerEvent) => {
    if (this.pressed === 'tool') {
      this.flushMove()
      this.options.tool.onPointerUp(toPointerInput(event))
      this.update()
    }
    this.pressed = null
  }

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.pressed) this.cancel()
  }

  private readonly cancel = () => {
    this.pressed = null
    this.pendingMove = null
    this.options.tool.cancel()
    this.update()
  }

  private readonly handleWheel = (event: WheelEvent) => {
    event.preventDefault()
    const point = { x: event.offsetX, y: event.offsetY }
    // Chromium reports a pinch on the trackpad as a wheel with the Ctrl key
    if (event.ctrlKey) this.options.onZoom(Math.exp(-event.deltaY * 0.01), point)
    else if (event.altKey) this.options.onZoom(Math.exp(-event.deltaY * 0.002), point)
    else this.options.onPan({ x: -event.deltaX, y: -event.deltaY })
  }

  private update() {
    this.options.canvas.style.cursor = this.options.tool.getCursor()
    this.options.onUpdate()
  }
}

const toPointerInput = (event: PointerEvent): PointerInput => ({
  point: { x: event.offsetX, y: event.offsetY },
  pointerType: event.pointerType,
  shiftKey: event.shiftKey,
  modKey: IS_MAC ? event.metaKey : event.ctrlKey,
})
