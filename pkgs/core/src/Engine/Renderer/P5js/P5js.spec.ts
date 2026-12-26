import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Expression } from '../../../Values'
import { RenderContextBase } from '../../RenderContext/RenderContextBase'
import { P5jsRenderer } from './P5js'

vi.mock('./P5Hooks', () => ({
  P5Hooks: class {
    public p5 = {
      canvas: {},
      createCanvas: () => {},
      setup: () => {},
      draw: () => {},
    }
  },
}))

describe('P5js', () => {
  const renderer = new P5jsRenderer()
  it('Should accessible specified global objects', async () => {
    const sketch = await readFile(join(import.meta.dirname, 'specFixtures/globals.js'), 'utf8')
    const request = new RenderContextBase({
      width: 100,
      height: 100,
    } as any).toClipPreRenderContext({
      parameters: {
        sketch: new Expression('javascript', sketch),
        opacity: 1,
      },
    } as any)

    await renderer.beforeRender(request)
  })
})
