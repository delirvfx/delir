import P5 from 'p5'
import { runInSandbox } from '../../evaluator/expression/runInSandbox'
import type { createExpressionContext } from '../../evaluator/expression/createExpressionContext'
import type { Size } from '../../geometry/matrix'
import type { AssetResolver } from '../../params/values'

/** The same numbers have to be generated whenever the sketch is drawn from the beginning */
const RANDOM_SEED = 1

/** Runs a sketch of p5.js written by the user, drawing a frame at a time */
export class P5Sketch {
  private readonly p5: any
  private readonly scope: object
  private variables: Record<PropertyKey, unknown> = {}
  /** Files that the sketch is loading */
  private readonly loadings = new Set<Promise<void>>()
  private sketch: { setup?: unknown; draw?: unknown } = {}

  constructor(resolveAsset: AssetResolver) {
    this.p5 = new P5((p5: any) => {
      p5._loop = false // disable auto rendering
      p5.setup = () => {}
      p5.draw = () => {}
      p5.loadImage = (path: string, onLoad?: (image: unknown) => void, onError?: (error: unknown) => void) => {
        const assetId = /^delir:(.+)/.exec(path)?.[1]
        const url = assetId ? resolveAsset(assetId)?.path : path
        if (!url) throw new Error(`Asset not found (${path})`)

        const { promise, resolve } = Promise.withResolvers<void>()
        this.loadings.add(promise)
        const finish = (callback?: (result: unknown) => void) => (result: unknown) => {
          this.loadings.delete(promise)
          resolve()
          callback?.(result)
        }
        return P5.prototype.loadImage.call(this.p5, url, finish(onLoad), finish(onError))
      }
      // p5 appends its canvas to the page without a parent element
    }, document.createElement('div'))

    const { p5 } = this
    this.scope = new Proxy({ console, p5 } as Record<PropertyKey, unknown>, {
      has: (target, key) => key in target || key in p5 || key in this.variables,
      get: (target, key) => {
        if (key in target) return target[key]
        // Expose p5 drawing methods
        if (key in p5) return typeof p5[key] === 'function' ? p5[key].bind(p5) : p5[key]
        return this.variables[key]
      },
    })
  }

  public setup(code: string, { width, height }: Size, context: ReturnType<typeof createExpressionContext>) {
    this.variables = context
    // Functions declared by the sketch are visible only in the evaluated code, so take them out as its result.
    // p5 always has no-op `setup` and `draw`, so these names are resolvable even if the sketch doesn't declare them.
    this.sketch = runInSandbox(`${code}\n;({ setup, draw })`, this.scope)

    this.p5.pixelDensity(1)
    this.p5.createCanvas(width, height)
    this.p5.randomSeed(RANDOM_SEED)
    this.p5.noiseSeed(RANDOM_SEED)
    if (typeof this.sketch.setup === 'function') this.sketch.setup()
  }

  public async draw(frameOnClip: number, context: ReturnType<typeof createExpressionContext>) {
    // The same frame has to be drawn no matter how long the files take to load
    while (this.loadings.size > 0) await Promise.all(this.loadings)

    this.variables = context
    this.p5._setProperty('frameCount', frameOnClip + 1)
    if (typeof this.sketch.draw === 'function') this.sketch.draw()
  }

  public getCanvas(): HTMLCanvasElement {
    return this.p5.canvas
  }

  public destroy() {
    this.p5.remove()
  }
}
