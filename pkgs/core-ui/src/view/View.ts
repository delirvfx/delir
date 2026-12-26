import type { Delir } from '@delirvfx/core2'
import {
  centerViewport,
  fitViewport,
  panViewport,
  type Point,
  type Size,
  type Viewport,
  zoomViewport,
} from '@delirvfx/core2/geometry'
import type { Selection } from '../Selection'
import { SelectTool } from '../tools/SelectTool'
import type { Tool } from '../tools/Tool'
import { ToolController } from '../tools/ToolController'
import { type RGBAColor, ShapeBuffer } from './ShapeBuffer'
import { ViewRenderer } from './ViewRenderer'

export interface ViewColors {
  /** CSS colors */
  outline: string
  handle: string
  snapLine: string
}

const OUTLINE_WIDTH = 1.5
const HANDLE_SIZE = 9
const HANDLE_BORDER = 1.5
const MARQUEE_OPACITY = 0.15

interface Mounted {
  canvas: HTMLCanvasElement
  renderer: ViewRenderer
  controller: ToolController
  resizeObserver: ResizeObserver
  colors: Record<keyof ViewColors, RGBAColor>
}

/** Shows the preview on a canvas, with what is needed to edit the selected clips */
export class View {
  private viewport: Viewport = { scale: 1, x: 0, y: 0 }
  private readonly listeners = new Set<() => void>()
  private readonly tool: Tool
  private readonly unsubscribes: (() => void)[]
  /** Size of the canvas in CSS pixels */
  private size: Size = { width: 0, height: 0 }
  private composition: Size | null = null
  private image: VideoFrame | null = null
  private mounted: Mounted | null = null
  private drawRequest: number | null = null
  /** Margin to fit with, when it was requested before the size of the canvas is known */
  private pendingFitMargin: number | null = null

  constructor(
    private readonly delir: Delir,
    private readonly selection: Selection,
    private readonly device: GPUDevice,
  ) {
    this.tool = new SelectTool(delir, selection, () => this.viewport)
    this.unsubscribes = [
      selection.subscribe(() => this.requestDraw()),
      delir.spatial.subscribe(() => this.requestDraw()),
      delir.preview.subscribe(() => this.requestDraw()),
    ]
  }

  /** Create a canvas that fills the element. Returns a function to remove it. */
  public mount(container: HTMLElement, colors: ViewColors): () => void {
    this.unmount()
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'display: block; width: 100%; height: 100%; touch-action: none'
    container.append(canvas)

    const resizeObserver = new ResizeObserver(([entry]) => this.resize(entry))
    this.mounted = {
      canvas,
      renderer: new ViewRenderer(this.device, canvas),
      controller: new ToolController({
        canvas,
        tool: this.tool,
        canEdit: () => !this.delir.preview.getState().isPlaying,
        onPan: (movement) => this.setViewport(panViewport(this.viewport, movement)),
        onZoom: (rate, point) => this.setViewport(zoomViewport(this.viewport, this.viewport.scale * rate, point)),
        onUpdate: () => this.requestDraw(),
      }),
      resizeObserver,
      colors: {
        outline: parseColor(colors.outline),
        handle: parseColor(colors.handle),
        snapLine: parseColor(colors.snapLine),
      },
    }
    resizeObserver.observe(canvas, { box: 'device-pixel-content-box' })
    this.delir.preview.setImageListener((image, composition) => this.showImage(image, composition))
    return () => this.unmount()
  }

  /** The same object is returned until it changes */
  public getViewport(): Viewport {
    return this.viewport
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  /** Show the composition on the center with the scale */
  public setScale(scale: number) {
    if (this.composition) this.setViewport(centerViewport(this.composition, this.size, scale))
  }

  /** Show the whole composition on the center with a margin, without enlarging it. It may not be drawn yet. */
  public fit(composition: Size, margin: number) {
    this.composition = composition
    if (this.size.width === 0) this.pendingFitMargin = margin
    else this.setViewport(fitViewport(composition, this.size, margin))
  }

  public destroy() {
    this.unmount()
    for (const unsubscribe of this.unsubscribes) unsubscribe()
  }

  private unmount() {
    if (!this.mounted) return
    const { renderer, controller, resizeObserver } = this.mounted
    this.delir.preview.setImageListener(null)
    if (this.drawRequest !== null) cancelAnimationFrame(this.drawRequest)
    this.drawRequest = null
    resizeObserver.disconnect()
    controller.destroy()
    renderer.destroy()
    this.mounted = null
    this.image?.close()
    this.image = null
  }

  private showImage(image: VideoFrame | null, composition: Size | null) {
    this.image?.close()
    this.image = image

    const isResized = composition?.width !== this.composition?.width || composition?.height !== this.composition?.height
    this.composition = composition
    if (composition && isResized) this.setScale(this.viewport.scale)
    this.requestDraw()
  }

  private resize({ contentRect, devicePixelContentBoxSize: [pixels] }: ResizeObserverEntry) {
    const { canvas } = this.mounted!
    const { width, height } = contentRect
    canvas.width = pixels.inlineSize
    canvas.height = pixels.blockSize

    const isFirst = this.size.width === 0
    const movement = { x: (width - this.size.width) / 2, y: (height - this.size.height) / 2 }
    this.size = { width, height }
    if (isFirst && this.composition && this.pendingFitMargin !== null) {
      this.fit(this.composition, this.pendingFitMargin)
      this.pendingFitMargin = null
    } else if (isFirst) this.setScale(this.viewport.scale)
    // Keep what is on the center
    else this.setViewport(panViewport(this.viewport, movement))
    // Changing the size erased the canvas
    this.draw()
  }

  private setViewport(viewport: Viewport) {
    this.viewport = viewport
    for (const listener of this.listeners) listener()
    this.requestDraw()
  }

  private requestDraw() {
    if (!this.mounted || this.drawRequest !== null) return
    this.drawRequest = requestAnimationFrame(() => {
      this.drawRequest = null
      this.draw()
    })
  }

  private draw() {
    if (!this.mounted || this.size.width === 0 || this.size.height === 0) return
    const { image, composition, viewport } = this
    const picture = image && composition ? { image, composition } : null
    this.mounted.renderer.draw({ picture, viewport, shapes: this.createShapes(this.mounted.colors) }, this.size)
  }

  private createShapes({ outline, handle, snapLine }: Mounted['colors']): ShapeBuffer {
    const shapes = new ShapeBuffer()
    if (this.delir.preview.getState().isPlaying) return shapes

    for (const { corners, handles } of this.delir.spatial.outlinesOf(this.selection.getClipIds(), this.viewport)) {
      shapes.addOutline(corners, OUTLINE_WIDTH, outline)
      for (const { id, position } of handles) {
        if (id === 'rotate') {
          shapes.addCircle(position, HANDLE_SIZE / 2 + HANDLE_BORDER, outline)
          shapes.addCircle(position, HANDLE_SIZE / 2, handle)
        } else {
          shapes.addSquare(position, HANDLE_SIZE + HANDLE_BORDER * 2, outline)
          shapes.addSquare(position, HANDLE_SIZE, handle)
        }
      }
    }

    const { marquee, snapLines } = this.tool.getOverlay()
    for (const { axis, position } of snapLines) {
      const [from, to]: Point[] =
        axis === 'x'
          ? [
              { x: position, y: 0 },
              { x: position, y: this.size.height },
            ]
          : [
              { x: 0, y: position },
              { x: this.size.width, y: position },
            ]
      shapes.addLine(from, to, 1, snapLine)
    }
    if (marquee) {
      const { from, to } = marquee
      const corners = [from, { x: to.x, y: from.y }, to, { x: from.x, y: to.y }]
      const [r, g, b] = outline
      shapes.addPolygon(corners, [r, g, b, MARQUEE_OPACITY])
      shapes.addOutline(corners, 1, outline)
    }
    return shapes
  }
}

/** Convert any CSS color to numbers from 0 to 1 */
const parseColor = (color: string): RGBAColor => {
  const context = new OffscreenCanvas(1, 1).getContext('2d')!
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255, a / 255]
}
