import { compareOrder } from './order'
import type { Clip, Entity, EntityByTable, Keyframe, TableName } from './schema'

const NO_IDS: readonly string[] = Object.freeze([])
const NO_KEYFRAMES: readonly Keyframe[] = Object.freeze([])

type ReadEntity = <T extends TableName>(table: T, id: string) => EntityByTable[T] | null

interface Children {
  ids: Set<string>
  /** Sorted IDs. The same array is returned until the order changes. */
  sorted: readonly string[]
  isStale: boolean
}

interface Track {
  ids: Set<string>
  sorted: readonly Keyframe[] | null
}

/** Clips of a layer in order of time, to find the ones at a frame without reading all of them */
interface ClipTimeline {
  clips: Clip[]
  /** Latest end of the clips up to each index */
  maxEnds: number[]
}

/** The parent of every entity in a list. Assets and compositions belong to the project. */
export const getParentId = (table: TableName, entity: Entity): string => {
  switch (table) {
    case 'layers':
      return (entity as EntityByTable['layers']).compositionId
    case 'clips':
      return (entity as Clip).layerId
    case 'effects':
      return (entity as EntityByTable['effects']).clipId
    case 'keyframes':
      return (entity as Keyframe).ownerId
    default:
      return ''
  }
}

/** Sort by the order of the list, or by time for clips and keyframes */
export const sortSiblings = (table: TableName, entities: Entity[]): Entity[] =>
  entities.sort((a, b) => {
    if (table === 'clips') return (a as Clip).placedFrame - (b as Clip).placedFrame || (a.id < b.id ? -1 : 1)
    if (table === 'keyframes') {
      return (a as Keyframe).frameOnClip - (b as Keyframe).frameOnClip || (a.id < b.id ? -1 : 1)
    }
    return compareOrder(a as EntityByTable['layers'], b as EntityByTable['layers'])
  })

export const getTrackKey = (ownerId: string, paramName: string) => `${ownerId}/${paramName}`

/** Derived lists of the document, updated only where entities changed */
export class DocumentIndex {
  private readonly children = new Map<string, Children>()
  private readonly tracks = new Map<string, Track>()
  private readonly timelines = new Map<string, ClipTimeline>()

  constructor(private readonly read: ReadEntity) {}

  public clear() {
    this.children.clear()
    this.tracks.clear()
    this.timelines.clear()
  }

  public update(table: TableName, id: string, before: Entity | null, after: Entity | null) {
    if (table === 'keyframes') {
      this.updateTrack(id, before as Keyframe | null, after as Keyframe | null)
    }

    for (const [entity, isRemoved] of [
      [before, true],
      [after, false],
    ] as const) {
      if (!entity) continue
      const parentId = getParentId(table, entity)
      const key = `${table}/${parentId}`
      let children = this.children.get(key)
      if (!children) {
        children = { ids: new Set(), sorted: NO_IDS, isStale: true }
        this.children.set(key, children)
      }
      if (isRemoved) children.ids.delete(id)
      else children.ids.add(id)
      children.isStale = true
      if (table === 'clips') this.timelines.delete(parentId)
    }
  }

  /** IDs of the children in the order of the list, or of the time for clips and keyframes */
  public getChildIds(table: TableName, parentId: string): readonly string[] {
    const children = this.children.get(`${table}/${parentId}`)
    if (!children) return NO_IDS
    if (!children.isStale) return children.sorted

    const sorted = sortSiblings(
      table,
      [...children.ids].map((id) => this.read(table, id)!),
    ).map(({ id }) => id)

    const isSame = sorted.length === children.sorted.length && sorted.every((id, i) => id === children.sorted[i])
    if (!isSame) children.sorted = sorted
    children.isStale = false
    return children.sorted
  }

  /** Keyframes of a parameter in order of time */
  public getTrack(ownerId: string, paramName: string): readonly Keyframe[] {
    const track = this.tracks.get(getTrackKey(ownerId, paramName))
    if (!track) return NO_KEYFRAMES
    track.sorted ??= [...track.ids]
      .map((id) => this.read('keyframes', id)!)
      .sort((a, b) => a.frameOnClip - b.frameOnClip)
    return track.sorted
  }

  public findClipsAt(layerId: string, frame: number): Clip[] {
    const { clips, maxEnds } = this.getTimeline(layerId)

    let low = 0
    let high = clips.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (clips[middle].placedFrame <= frame) low = middle + 1
      else high = middle
    }

    const found: Clip[] = []
    for (let i = low - 1; i >= 0 && maxEnds[i] > frame; i--) {
      if (clips[i].placedFrame + clips[i].durationFrames > frame) found.unshift(clips[i])
    }
    return found
  }

  private getTimeline(layerId: string): ClipTimeline {
    const existing = this.timelines.get(layerId)
    if (existing) return existing

    const clips = this.getChildIds('clips', layerId).map((id) => this.read('clips', id)!)
    let maxEnd = 0
    const maxEnds = clips.map((clip) => (maxEnd = Math.max(maxEnd, clip.placedFrame + clip.durationFrames)))
    const timeline = { clips, maxEnds }
    this.timelines.set(layerId, timeline)
    return timeline
  }

  private updateTrack(id: string, before: Keyframe | null, after: Keyframe | null) {
    if (before) {
      const track = this.tracks.get(getTrackKey(before.ownerId, before.paramName))
      track?.ids.delete(id)
      if (track) track.sorted = null
    }
    if (after) {
      const key = getTrackKey(after.ownerId, after.paramName)
      const track = this.tracks.get(key) ?? { ids: new Set(), sorted: null }
      track.ids.add(id)
      track.sorted = null
      this.tracks.set(key, track)
    }
  }
}
