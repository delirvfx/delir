import { encode } from '@msgpack/msgpack'
import { decode as decodeCbor } from 'cborg'
import { DelirDocument } from '../document/DelirDocument'
import fixture2017 from './legacy/fixtures/2017091401.delir.json'
import fixture2019 from './legacy/fixtures/2019052601.delir.json'
import { decodeProjectFile, encodeProjectFile } from './projectFile'

describe('decodeProjectFile', () => {
  it.each([
    ['2017091401', fixture2017],
    ['2019052601', fixture2019],
  ])('Should convert the legacy version %s', (_, fixture) => {
    const { data } = decodeProjectFile(encode({ project: fixture }))
    expect(Object.fromEntries(Object.entries(data).map(([name, list]) => [name, list.length]))).toEqual({
      assets: 3,
      compositions: 1,
      layers: 5,
      clips: 4,
      effects: 1,
      keyframes: 6,
    })

    const document = new DelirDocument(data)
    const [{ layers }] = (fixture as any).__value.compositions.map(({ __value }: any) => __value)
    const [compositionId] = document.getChildIds('compositions')
    expect(document.getChildIds('layers', compositionId)).toEqual(layers.map(({ __value }: any) => __value.id))
    expect(data.assets[0].path).toBe(
      'file:///Users/ragg/workspace/delir/packages/delir/utils/Dev/ExampleProject1/big_buck_bunny.mp4',
    )
    expect(data.keyframes.map(({ value }) => (value as any)?.type).filter(Boolean)).toContain('asset')
  })

  it('Should join the easing at both ends of a segment into the curve of its beginning', () => {
    const project = structuredClone(fixture2017) as any
    const clips = project.__value.compositions[0].__value.layers.flatMap(({ __value }: any) => __value.clips)
    const { __value: clip } = clips[0]
    const keyframe = (value: number, frameOnClip: number, ease: object) => ({
      __type: 'entity:Keyframe',
      __value: { id: `${frameOnClip}`, value, frameOnClip, ...ease },
    })
    clip.keyframes = {
      x: [
        keyframe(2, 20, { easeInParam: [0.6, 0.7], easeOutParam: [0.8, 0.9] }),
        keyframe(1, 10, { easeInParam: [0.1, 0.2], easeOutParam: [0.3, 0.4] }),
      ],
    }
    const { data } = decodeProjectFile(encode({ project }))
    const curves = data.keyframes.filter(({ ownerId }) => ownerId === clip.id).map(({ id, curve }) => [id, curve])
    expect(curves).toEqual([
      ['10', { type: 'bezier', points: [0.3, 0.4, 0.6, 0.7] }],
      ['20', { type: 'bezier', points: [0, 0, 1, 1] }],
    ])
  })

  it('Should give another ID to a duplicated entity', () => {
    const project = structuredClone(fixture2017) as any
    const { assets } = project.__value
    assets.push(structuredClone(assets[0]))
    const { data } = decodeProjectFile(encode({ project }))
    expect(new Set(data.assets.map(({ id }) => id)).size).toBe(4)
  })

  it('Should restore what was encoded, with replaced paths', () => {
    const { data } = decodeProjectFile(encode({ project: fixture2017 }))
    expect(decodeProjectFile(encodeProjectFile(data))).toEqual({ data, packedAssets: null })

    const [{ id }] = data.assets
    const packedAssets = { [id]: { fileName: 'a.mp4', tmpName: 'b.mp4' } }
    const packed = decodeProjectFile(encodeProjectFile(data, { assetPaths: { [id]: 'file:///new' }, packedAssets }))
    expect(packed.data.assets[0].path).toBe('file:///new')
    expect(packed.packedAssets).toEqual(packedAssets)
  })

  it('Should save as CBOR that other tools can recognize', () => {
    const { data } = decodeProjectFile(encode({ project: fixture2017 }))
    const bytes = encodeProjectFile(data)
    expect([...bytes.subarray(0, 3)]).toEqual([0xd9, 0xd9, 0xf7])
    expect(decodeCbor(bytes.subarray(3))).toMatchObject({ format: 'delir-project', schemaVersion: 1 })
  })

  it('Should open the current schema saved as MessagePack', () => {
    const { data } = decodeProjectFile(encode({ project: fixture2017 }))
    const bytes = encode({ format: 'delir-project', schemaVersion: 1, project: data, assets: null })
    expect(decodeProjectFile(bytes)).toEqual({ data, packedAssets: null })
  })

  it('Should refuse files of newer versions and other formats', () => {
    expect(() => decodeProjectFile(encode({ format: 'delir-project', schemaVersion: 999 }))).toThrow(/newer version/)
    expect(() => decodeProjectFile(encode({}))).toThrow(/not a project/)
  })
})
