import { createCommands } from './commands'
import { DelirDocument } from './DelirDocument'
import { History } from './history'
import { createOrderBetween, createOrderSequence } from './order'
import type { ProjectData } from './schema'

const COMPOSITION = {
  name: 'comp',
  width: 640,
  height: 360,
  framerate: 30,
  durationFrames: 300,
  samplingRate: 48000,
  audioChannels: 2,
  backgroundColor: { type: 'rgb', r: 0, g: 0, b: 0 },
} as const

const setup = () => {
  const document = new DelirDocument()
  const commands = createCommands(document)
  const history = new History(document)
  const compositionId = commands.compositions.add(COMPOSITION)
  const layerIds = ['front', 'middle', 'back'].map((name) => commands.layers.add({ compositionId, name, at: 'last' }))
  const addClip = (layerIndex: number, placedFrame = 0) =>
    commands.clips.add({ layerId: layerIds[layerIndex], renderer: 'solid', placedFrame, durationFrames: 30 })
  return { document, commands, history, compositionId, layerIds, addClip }
}

const sortData = (data: ProjectData) =>
  Object.fromEntries(
    Object.entries(data).map(([name, list]) => [name, list.toSorted((a, b) => (a.id < b.id ? -1 : 1))]),
  )

describe('order', () => {
  it('Should create keys between any neighbors', () => {
    let keys = createOrderSequence(3)
    for (let i = 0; i < 500; i++) {
      const index = (i * 7919) % (keys.length + 1)
      keys = keys.toSpliced(index, 0, createOrderBetween(keys[index - 1] ?? null, keys[index] ?? null))
    }
    expect(keys.toSorted()).toEqual(keys)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('commands', () => {
  it('Should put layers at the told position', () => {
    const { document, commands, compositionId, layerIds } = setup()
    const [front, middle, back] = layerIds

    commands.layers.move(back, { before: middle })
    expect(document.getChildIds('layers', compositionId)).toEqual([front, back, middle])

    commands.layers.move(front, { after: middle })
    expect(document.getChildIds('layers', compositionId)).toEqual([back, middle, front])

    const added = commands.layers.add({ compositionId, at: 'first' })
    expect(document.getChildIds('layers', compositionId)[0]).toBe(added)
  })

  it('Should remove descendants together', () => {
    const { document, commands, compositionId, addClip } = setup()
    const clipId = addClip(0)
    const effectId = commands.effects.add(clipId, { processor: 'plugin' })
    commands.keyframes.set({ ownerId: effectId, paramName: 'x', frameOnClip: 0 }, { value: 1 })

    commands.compositions.remove(compositionId)
    expect(Object.values(document.toData()).flat()).toEqual([])
  })

  it('Should keep a constant parameter constant, and add keyframes to an animated one', () => {
    const { document, commands, addClip } = setup()
    const clipId = addClip(0)
    const change = (frameOnClip: number, value: number) =>
      commands.clips.applyParamChanges([{ clipId, paramName: 'x', frameOnClip, value }])
    const getTrack = () => document.getTrack(clipId, 'x').map(({ frameOnClip, value }) => [frameOnClip, value])

    change(10, 1)
    change(20, 2)
    expect(getTrack()).toEqual([[0, 2]])

    commands.keyframes.set({ ownerId: clipId, paramName: 'x', frameOnClip: 30 }, { value: 3 })
    change(20, 4)
    expect(getTrack()).toEqual([
      [0, 2],
      [20, 4],
      [30, 3],
    ])
  })

  it('Should move and copy clips across layers with their relation', () => {
    const { document, commands, layerIds, addClip } = setup()
    const clipIds = [addClip(0), addClip(1)]

    commands.clips.moveToLayer(clipIds, { baseClipId: clipIds[0], layerId: layerIds[1] })
    expect(clipIds.map((id) => document.get('clips', id)!.layerId)).toEqual([layerIds[1], layerIds[2]])

    const [copiedId] = commands.clips.copyToLayer([clipIds[0]], { baseClipId: clipIds[0], layerId: layerIds[0] })
    expect(document.getChildIds('clips', layerIds[0])).toEqual([copiedId])
  })

  it('Should paste copied clips even after the originals were removed', () => {
    const { document, commands, layerIds, addClip } = setup()
    const clipIds = [addClip(0, 10), addClip(1, 40)]
    commands.keyframes.set({ ownerId: clipIds[1], paramName: 'x', frameOnClip: 5 }, { value: 7 })
    commands.effects.add(clipIds[1], { processor: 'plugin', params: { y: 8 } })

    const snapshot = commands.clips.copy(clipIds)
    for (const id of clipIds) commands.clips.remove(id)
    const pasted = commands.clips.paste(snapshot, { layerId: layerIds[1], frame: 100 })

    expect(pasted.map((id) => document.get('clips', id))).toMatchObject([
      { layerId: layerIds[1], placedFrame: 100 },
      { layerId: layerIds[2], placedFrame: 130 },
    ])
    expect(document.getTrack(pasted[1], 'x')[0]).toMatchObject({ frameOnClip: 5, value: 7 })
    const [effectId] = document.getChildIds('effects', pasted[1])
    expect(document.getTrack(effectId, 'y')[0].value).toBe(8)
  })
})

describe('DelirDocument', () => {
  it('Should write nothing when a transaction throws', () => {
    const { document, commands, history, addClip } = setup()
    const before = document.toData()
    const stateBefore = history.getState()

    expect(() =>
      document.transact(() => {
        const clipId = addClip(0)
        expect(document.get('clips', clipId)).not.toBeNull()
        commands.clips.remove('missing')
      }),
    ).toThrow('missing')
    expect(document.toData()).toEqual(before)
    expect(history.getState()).toBe(stateBefore)
  })

  it('Should return the same list until it changes', () => {
    const { document, commands, compositionId, layerIds } = setup()
    const list = document.getChildIds('layers', compositionId)
    commands.layers.update(layerIds[0], { name: 'renamed' })
    expect(document.getChildIds('layers', compositionId)).toBe(list)
  })

  it('Should find overlapping clips at a frame', () => {
    const { document, commands, layerIds, addClip } = setup()
    const long = commands.clips.add({ layerId: layerIds[0], renderer: 'solid', placedFrame: 0, durationFrames: 100 })
    const short = addClip(0, 10)
    addClip(0, 60)

    expect(document.findClipsAt(layerIds[0], 20).map(({ id }) => id)).toEqual([long, short])
    expect(document.findClipsAt(layerIds[0], 50).map(({ id }) => id)).toEqual([long])
    expect(document.findClipsAt(layerIds[0], 100)).toEqual([])
  })

  it('Should keep a replica same through edits, undo and redo', () => {
    const { document, commands, history, layerIds, addClip } = setup()
    const replica = new DelirDocument()
    replica.applyUpdate(document.encodeState())
    document.onUpdate((update) => replica.applyUpdate(update))

    const clipId = addClip(0)
    commands.clips.setPlacements([{ clipId, placedFrame: 50, durationFrames: 10 }])
    expect(replica.findClipsAt(layerIds[0], 55)).toHaveLength(1)
    history.undo()
    expect(replica.findClipsAt(layerIds[0], 55)).toHaveLength(0)
    history.redo()
    expect(sortData(replica.toData())).toEqual(sortData(document.toData()))
  })
})

describe('History', () => {
  it('Should return to the loaded state by undoing everything', () => {
    const { document } = setup()
    const loaded = new DelirDocument(document.toData())
    const commands = createCommands(loaded)
    const history = new History(loaded)
    const initial = sortData(loaded.toData())
    const [compositionId] = loaded.getChildIds('compositions')
    const [layerId, otherId] = loaded.getChildIds('layers', compositionId)

    const clipId = commands.clips.add({
      layerId,
      renderer: 'text',
      placedFrame: 0,
      durationFrames: 9,
      params: { x: 1 },
    })
    commands.effects.add(clipId, { processor: 'a' })
    commands.effects.move(commands.effects.add(clipId, { processor: 'b' }), 'first')
    commands.expressions.set('clips', clipId, 'x', { language: 'typescript', code: '1' })
    commands.clips.copyToLayer([clipId], { baseClipId: clipId, layerId: otherId })
    commands.layers.move(layerId, 'last')
    commands.layers.remove(layerId)
    commands.compositions.update(compositionId, { width: 1 })
    const edited = sortData(loaded.toData())

    let steps = 0
    for (; history.getState().canUndo; steps++) history.undo()
    expect(steps).toBe(9)
    expect(sortData(loaded.toData())).toEqual(initial)

    while (history.getState().canRedo) history.redo()
    expect(sortData(loaded.toData())).toEqual(edited)
  })

  it('Should join the changes of a group, and close it on undo', () => {
    const { document, commands, history, layerIds } = setup()
    history.beginGroup()
    commands.layers.update(layerIds[0], { name: 'a' })
    commands.layers.update(layerIds[0], { name: 'b' })
    history.undo()
    expect(document.get('layers', layerIds[0])!.name).toBe('front')

    commands.layers.update(layerIds[0], { name: 'c' })
    commands.layers.update(layerIds[0], { name: 'd' })
    history.undo()
    expect(document.get('layers', layerIds[0])!.name).toBe('c')
  })

  it('Should not leave an undo step when nothing was changed', () => {
    const document = new DelirDocument()
    const commands = createCommands(document)
    const id = commands.assets.add({ name: 'a', fileType: 'png', path: '' })
    const history = new History(document)
    commands.assets.update(id, { name: 'a' })
    expect(history.getState().canUndo).toBe(false)
  })

  it('Should give the update to replicas before notifying the change', () => {
    const document = new DelirDocument()
    const calls: string[] = []
    document.onChange(() => calls.push('change'))
    document.onUpdate(() => calls.push('update'))
    createCommands(document).assets.add({ name: 'a', fileType: 'png', path: '' })
    expect(calls).toEqual(['update', 'change'])
  })
})
