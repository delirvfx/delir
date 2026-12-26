import { createCommands } from '../document/commands'
import { DelirDocument } from '../document/DelirDocument'
import { LINEAR_CURVE } from '../document/schema'
import { UserCodeException } from '../exceptions'
import Type from '../params/TypeDescriptor'
import type { ColorRGB } from '../values'
import { createEvaluatorStack } from './createEvaluatorStack'
import { calcValueAt } from './keyframe/calcValueAt'
import { getOverrideKey } from './overlayDocument'
import { OVERRIDE_STAGE_ID } from './stages/overrideStage'

const setup = () => {
  const document = new DelirDocument()
  const commands = createCommands(document)
  const effectParameters = Type.float('value', { label: '', defaultValue: () => 5 }).properties
  const stack = createEvaluatorStack(
    document,
    (id) => ({ ...document.get('assets', id)!, path: `resolved:${id}` }),
    (processor) => (processor === 'known' ? effectParameters : null),
  )
  const compositionId = commands.compositions.add({
    name: '',
    width: 640,
    height: 360,
    framerate: 30,
    durationFrames: 300,
    samplingRate: 48000,
    audioChannels: 2,
    backgroundColor: { type: 'rgb', r: 0, g: 0, b: 0 },
  })
  const [front, back] = [0, 1].map(() => commands.layers.add({ compositionId, at: 'last' }))
  return { document, commands, stack, compositionId, front, back }
}

describe('calcValueAt', () => {
  const keyframe = (frameOnClip: number, value: any, ease = {}) =>
    ({ id: `${frameOnClip}`, frameOnClip, value, curve: LINEAR_CURVE, ...ease }) as any
  const [number, float, string, color] = Type.number('n', { label: '', defaultValue: () => 3 })
    .float('f', { label: '' })
    .string('s', { label: '' })
    .colorRgba('c', { label: '' }).properties

  it('Should return the default value without keyframes', () => {
    expect(calcValueAt(number, [], 0)).toBe(3)
    expect(calcValueAt(color, [], 0)).toEqual({ type: 'rgba', r: 0, g: 0, b: 0, a: 1 })
  })

  it('Should hold the first and the last value outside of keyframes', () => {
    const track = [keyframe(10, 1), keyframe(20, 2)]
    expect([0, 10, 20, 99].map((frame) => calcValueAt(float, track, frame))).toEqual([1, 1, 2, 2])
  })

  it('Should interpolate numbers and colors, and round only integers', () => {
    const track = [keyframe(0, 0), keyframe(4, 10)]
    expect(calcValueAt(float, track, 1)).toBeCloseTo(2.5)
    expect(calcValueAt(number, track, 1)).toBe(3)
    const colors = [
      keyframe(0, { type: 'rgba', r: 0, g: 0, b: 0, a: 0 }),
      keyframe(2, { type: 'rgba', r: 100, g: 50, b: 0, a: 1 }),
    ]
    expect(calcValueAt(color, colors, 1)).toEqual({ type: 'rgba', r: 50, g: 25, b: 0, a: 0.5 })
  })

  it('Should follow the easing curve', () => {
    const track = [keyframe(0, 0, { curve: { type: 'bezier', points: [1, 0, 1, 1] } }), keyframe(100, 100)]
    expect(calcValueAt(float, track, 50)).toBeLessThan(50)
  })

  it('Should keep the value until the next keyframe with a holding curve', () => {
    const track = [keyframe(0, 0, { curve: { type: 'hold' } }), keyframe(100, 100)]
    expect([0, 99, 100].map((frame) => calcValueAt(float, track, frame))).toEqual([0, 0, 100])
  })

  it('Should bounce on the next value', () => {
    const track = [keyframe(0, 0, { curve: { type: 'bounce' } }), keyframe(1000, 100)]
    const values = Array.from({ length: 1001 }, (_, frame) => calcValueAt(float, track, frame) as number)
    expect(values[0]).toBe(0)
    expect(values[1000]).toBe(100)
    expect(Math.max(...values)).toBeLessThanOrEqual(100.001)
    expect(values.filter((value, i) => value > 99.9 && value > values[i - 1] && value >= values[i + 1])).toHaveLength(3)
  })

  it('Should go beyond the values except for colors', () => {
    const curve = { type: 'bezier', points: [0.3, 2, 0.7, 2] }
    expect(calcValueAt(float, [keyframe(0, 0, { curve }), keyframe(100, 100)], 60)).toBeGreaterThan(100)
    const white = { type: 'rgba', r: 255, g: 255, b: 255, a: 1 }
    const black = { type: 'rgba', r: 0, g: 0, b: 0, a: 0 }
    expect(calcValueAt(color, [keyframe(0, white, { curve }), keyframe(100, black)], 60)).toEqual(black)
  })

  it('Should keep texts until the next keyframe', () => {
    const track = [keyframe(10, 'a'), keyframe(50, 'b')]
    expect([0, 49, 50].map((frame) => calcValueAt(string, track, frame))).toEqual(['a', 'a', 'b'])
  })
})

describe('DocumentEvaluatorStack', () => {
  it('Should list the clips at the frame from the back to the front', () => {
    const { commands, stack, compositionId, front, back } = setup()
    const clip = { renderer: 'solid', placedFrame: 10, durationFrames: 10 } as const
    const frontId = commands.clips.add({ ...clip, layerId: front })
    const backId = commands.clips.add({ ...clip, layerId: back, placedFrame: 15 })

    const list = (frame: number) => stack.evaluate(compositionId, frame)!.clips.map(({ clipId }) => clipId)
    expect([9, 10, 15, 20, 25].map(list)).toEqual([[], [frontId], [backId, frontId], [backId], []])
  })

  it('Should apply expressions with the values of the clip and its effects', () => {
    const { commands, stack, compositionId, front } = setup()
    const clipId = commands.clips.add({ layerId: front, renderer: 'text', placedFrame: 10, durationFrames: 50 })
    const effectId = commands.effects.add(clipId, { processor: 'known', referenceName: 'fx', params: { value: 7 } })
    commands.effects.add(clipId, { processor: 'missing' })
    commands.keyframes.set({ ownerId: clipId, paramName: 'x', frameOnClip: 0 }, { value: 4 })
    const set = (table: 'clips' | 'effects', id: string, paramName: string, code: string) =>
      commands.expressions.set(table, id, paramName, { language: 'typescript', code })

    set('clips', clipId, 'text', '`${thisComp.frame}:${thisComp.time as number}:${thisClip.frame}`')
    set('clips', clipId, 'x', 'currentValue + thisClip.effect("fx").params.value')
    set('effects', effectId, 'value', 'thisClip.params.x * 2')

    const [clip] = stack.evaluate(compositionId, 15)!.clips
    expect(clip).toMatchObject({ frameOnClip: 5, params: { text: '15:0.5:5', x: 11 } })
    expect(clip.effects.map(({ processor, params }) => [processor, params])).toEqual([
      ['known', { value: 8 }],
      ['missing', {}],
    ])
  })

  it('Should tell where an expression failed', () => {
    const { commands, stack, compositionId, front } = setup()
    const clipId = commands.clips.add({ layerId: front, renderer: 'solid', placedFrame: 0, durationFrames: 50 })
    commands.expressions.set('clips', clipId, 'x', { language: 'typescript', code: 'notDefined' })

    let error: unknown
    try {
      stack.evaluate(compositionId, 0)
    } catch (e) {
      error = e
    }
    expect(error).toBeInstanceOf(UserCodeException)
    expect(error).toMatchObject({ location: { type: 'clip', entityId: clipId, paramName: 'x' } })
  })

  it('Should show overrides without changing the document', () => {
    const { document, commands, stack, compositionId, front } = setup()
    const clipId = commands.clips.add({ layerId: front, renderer: 'solid', placedFrame: 0, durationFrames: 10 })
    const clip = document.get('clips', clipId)!
    const entity = { ...clip, placedFrame: 100 }

    stack.setState(
      OVERRIDE_STAGE_ID,
      new Map([[getOverrideKey('clips', clipId), { table: 'clips', id: clipId, entity }]]),
    )
    expect(stack.evaluate(compositionId, 5)!.clips).toHaveLength(0)
    expect(stack.evaluate(compositionId, 105)!.clips).toHaveLength(1)

    stack.setState(OVERRIDE_STAGE_ID, null)
    expect(stack.evaluate(compositionId, 5)!.clips).toHaveLength(1)
    expect(document.get('clips', clipId)).toBe(clip)
  })

  it('Should pile stages of the app by priority', () => {
    const { commands, stack, compositionId, front } = setup()
    commands.clips.add({ layerId: front, renderer: 'solid', placedFrame: 0, durationFrames: 10, params: { x: 1 } })
    const createStage = (id: string, priority: number, change: (x: number) => number) => ({
      id,
      priority,
      evaluateScene: (scene: any) => ({
        ...scene,
        clips: scene.clips.map((clip: any) => ({ ...clip, params: { ...clip.params, x: change(clip.params.x) } })),
      }),
    })
    stack.add(createStage('double', 210, (x) => x * 2))
    stack.add(createStage('increment', 200, (x) => x + 1))
    expect(stack.evaluate(compositionId, 0)!.clips[0].params.x).toBe(4)
  })

  it('Should give class instances of colors and resolved assets', () => {
    const { commands, stack, compositionId, front } = setup()
    const assetId = commands.assets.add({ name: 'a', fileType: 'png', path: 'file:///a.png' })
    commands.clips.add({
      layerId: front,
      renderer: 'solid',
      placedFrame: 0,
      durationFrames: 10,
      params: { color: { type: 'rgb', r: 1, g: 2, b: 3 } },
    })
    commands.clips.add({
      layerId: front,
      renderer: 'image',
      placedFrame: 0,
      durationFrames: 10,
      params: { source: { type: 'asset', assetId } },
    })
    const clips = stack.evaluate(compositionId, 0)!.clips
    const paramsOf = (renderer: string) => clips.find((clip) => clip.renderer === renderer)!.params
    expect((paramsOf('solid').color as ColorRGB).toCSSColor()).toBe('rgba(1, 2, 3, 1)')
    expect(paramsOf('image').source).toMatchObject({ id: assetId, path: `resolved:${assetId}` })
  })
})
