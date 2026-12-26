import { createColumns, PeakCollector, SAMPLES_PER_PEAK } from './Peaks'
import { calcThumbnailInterval, listThumbnailTiles } from './thumbnailTiles'

describe('PeakCollector', () => {
  it('Should join channels and samples given in pieces', () => {
    const collector = new PeakCollector()
    const left = new Float32Array(SAMPLES_PER_PEAK + 10).fill(0.5)
    const right = new Float32Array(SAMPLES_PER_PEAK + 10).fill(-1)
    collector.add([left.subarray(0, 100), right.subarray(0, 100)])
    expect([...collector.take()]).toEqual([])
    collector.add([left.subarray(100), right.subarray(100)])
    expect([...collector.take()]).toEqual([-127, 64])
    collector.finish()
    expect([...collector.take()]).toEqual([-127, 64])
  })
})

describe('createColumns', () => {
  const peaks = Int8Array.from([-127, 0, 0, 127, 0, 0, -127, 127])

  it('Should summarize several peaks into a column', () => {
    const { mins, maxes } = createColumns(peaks, { begin: 0, step: 2, count: 3 })
    expect([[...mins], [...maxes]]).toEqual([
      [-1, -1, 0],
      [1, 1, 0],
    ])
  })

  it('Should repeat a peak when columns are narrower, and be silent before the sound', () => {
    const { maxes } = createColumns(peaks, { begin: -1, step: 0.5, count: 5 })
    expect([...maxes]).toEqual([0, 0, 0, 0, 1])
  })
})

describe('Thumbnail tiles', () => {
  it('Should use the same interval in a range of scales', () => {
    expect([1, 1.9, 2, 0.6].map(calcThumbnailInterval)).toEqual([1, 1, 2, 0.5])
  })

  it('Should list only the tiles in the range', () => {
    const tiles = listThumbnailTiles({
      range: { left: 110, right: 210 },
      tileWidth: 50,
      interval: 1,
      toMediaTime: (left) => 3 + left / 50,
    })
    expect(tiles).toEqual([
      { left: 100, index: 5 },
      { left: 150, index: 6 },
      { left: 200, index: 7 },
    ])
  })
})
