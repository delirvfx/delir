import { createCommands } from '../document/commands'
import { DelirDocument } from '../document/DelirDocument'
import { LINEAR_CURVE } from '../document/schema'
import { type EntityOverrides, getOverrideKey, overlayDocument } from '../evaluator/overlayDocument'
import { EntityStore } from './EntityStore'

const setup = () => {
  const document = new DelirDocument()
  const commands = createCommands(document)
  let overrides: EntityOverrides = new Map()
  const store = new EntityStore(document, () => (overrides.size > 0 ? overlayDocument(document, overrides) : document))
  const compositionId = commands.compositions.add({
    name: '',
    width: 1,
    height: 1,
    framerate: 30,
    durationFrames: 1,
    samplingRate: 48000,
    audioChannels: 2,
    backgroundColor: { type: 'rgb', r: 0, g: 0, b: 0 },
  })
  const layerId = commands.layers.add({ compositionId })
  const clip = { layerId, renderer: 'solid', placedFrame: 0, durationFrames: 1 } as const
  const [clipId, otherId] = [0, 1].map(() => commands.clips.add({ ...clip, params: { x: 0 } }))
  const setOverrides = (next: EntityOverrides) => {
    const previous = overrides
    overrides = next
    store.notifyOverrides(previous, next)
  }
  return { commands, store, layerId, clipId, otherId, setOverrides }
}

describe('EntityStore', () => {
  it('Should return the same references on every reading while a value is overridden', () => {
    const { store, layerId, clipId, setOverrides } = setup()
    const entity = { id: 'new', ownerId: clipId, paramName: 'y', frameOnClip: 0, value: 5, curve: LINEAR_CURVE }
    setOverrides(new Map([[getOverrideKey('keyframes', 'new'), { table: 'keyframes', id: 'new', entity }]]))

    expect(store.getTrack(clipId, 'y')).toEqual([entity])
    expect(store.getTrack(clipId, 'y')).toBe(store.getTrack(clipId, 'y'))
    expect(store.getChildIds('keyframes', clipId)).toBe(store.getChildIds('keyframes', clipId))
    expect(store.getChildIds('clips', layerId)).toBe(store.getChildIds('clips', layerId))
  })

  it('Should notify only the listeners of what was changed', () => {
    const { commands, store, layerId, clipId, otherId } = setup()
    const [onClip, onOther, onList, onTrack] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()]
    store.subscribe('clips', clipId, onClip)
    store.subscribe('clips', otherId, onOther)
    store.subscribeChildIds('clips', layerId, onList)
    store.subscribeTrack(clipId, 'x', onTrack)

    const ids = store.getChildIds('clips', layerId)
    commands.clips.setPlacements([{ clipId, placedFrame: 0, durationFrames: 9 }])
    expect([onClip, onOther, onTrack].map((fn) => fn.mock.calls.length)).toEqual([1, 0, 0])
    expect(store.getChildIds('clips', layerId)).toBe(ids)

    commands.keyframes.set({ ownerId: clipId, paramName: 'x', frameOnClip: 0 }, { value: 1 })
    expect(onTrack).toHaveBeenCalledTimes(1)
    expect(onClip).toHaveBeenCalledTimes(1)
  })
})
