import P5 from 'p5'
import { runInSandbox } from '../../evaluator/expression/runInSandbox'
import type { createExpressionContext } from '../../evaluator/expression/createExpressionContext'
import type { Size } from '../../geometry/matrix'
import type { AssetResolver } from '../../params/values'
import { loadImageLazily } from './loadImageLazily'

/** The same numbers have to be generated whenever the sketch is drawn from the beginning */
const RANDOM_SEED = 1

// They inspect scripts of the page instead of the sketch, and are written only to the console
P5.disableFriendlyErrors = true

/** Runs a sketch of p5.js written by the user, drawing a frame at a time */
export class P5Sketch {
  private readonly p5: any
  private readonly starting: Promise<void>
  private readonly scope: object
  private variables: Record<PropertyKey, unknown> = {}
  /** Files that the sketch is loading */
  private readonly loadings = new Set<Promise<unknown>>()

  constructor(resolveAsset: AssetResolver) {
    const { promise: starting, resolve: finishStarting } = Promise.withResolvers<void>()
    this.starting = starting

    // p5 appends its canvas to the page without a parent element
    this.p5 = new P5((p5: any) => {
      p5._loop = false // disable auto rendering
      p5._recording = true // disable the rendering that follows the start
      p5.setup = finishStarting
      p5.createCanvas = (...args: unknown[]) => {
        const canvas = P5.prototype.createCanvas.apply(p5, args)
        // Every canvas starts with the density of the display, which the picture must not depend on
        p5.pixelDensity(1)
        return canvas
      }
      p5.loadImage = (path: string, onLoad?: (image: unknown) => void, onError?: (error: unknown) => void) => {
        const assetId = /^delir:(.+)/.exec(path)?.[1]
        const url = assetId ? resolveAsset(assetId)?.path : path
        if (!url) throw new Error(`Asset not found (${path})`)

        const { image, loading } = loadImageLazily(p5, url, onLoad, onError)
        this.loadings.add(loading)
        void loading.finally(() => this.loadings.delete(loading))
        return image
      }
    }, document.createElement('div'))

    const { p5 } = this
    // Without own `setup` and `draw`, a sketch that doesn't declare them would get the ones of `p5`
    this.scope = new Proxy({ console, p5, setup: undefined, draw: undefined } as Record<PropertyKey, unknown>, {
      has: (target, key) => key in target || key in p5 || key in this.variables,
      get: (target, key) => {
        if (key in target) return target[key]
        // Expose p5 drawing methods
        if (key in p5) return typeof p5[key] === 'function' ? p5[key].bind(p5) : p5[key]
        return this.variables[key]
      },
    })
  }

  public async setup(code: string, { width, height }: Size, context: ReturnType<typeof createExpressionContext>) {
    await this.starting

    this.variables = context
    // Functions declared by the sketch are visible only in the evaluated code, so take them out as its result
    const { setup, draw } = runInSandbox(`${code}\n;({ setup, draw })`, this.scope)
    if (typeof draw === 'function') this.p5.draw = draw

    this.p5.createCanvas(width, height)
    this.p5.randomSeed(RANDOM_SEED)
    this.p5.noiseSeed(RANDOM_SEED)
    if (typeof setup === 'function') await setup()
  }

  public async draw(frameOnClip: number, context: ReturnType<typeof createExpressionContext>) {
    // The same frame has to be drawn no matter how long the files take to load
    while (this.loadings.size > 0) await Promise.all(this.loadings)

    this.variables = context
    // `redraw` counts up before drawing
    this.p5.frameCount = frameOnClip
    await this.p5.redraw()
  }

  public getCanvas(): HTMLCanvasElement {
    return this.p5.canvas
  }

  public destroy() {
    void this.p5.remove()
  }
}
