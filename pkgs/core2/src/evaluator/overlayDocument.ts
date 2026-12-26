import type { DocumentReader } from '../document/DelirDocument'
import { getParentId, sortSiblings } from '../document/DocumentIndex'
import type { Clip, Entity, Keyframe, TableName } from '../document/schema'

export interface EntityOverride {
  table: TableName
  id: string
  entity: Entity | null
}

/** Entities to show instead, by `getOverrideKey` */
export type EntityOverrides = ReadonlyMap<string, EntityOverride>

export const getOverrideKey = (table: TableName, id: string) => `${table}/${id}`

/** Read a document with some entities replaced, without copying the others */
export const overlayDocument = (below: DocumentReader, overrides: EntityOverrides): DocumentReader => {
  const all = [...overrides.values()]
  const listReplaced = (table: TableName, matches: (entity: any) => boolean) =>
    all.flatMap((entry) => (entry.table === table && entry.entity && matches(entry.entity) ? [entry.entity] : []))
  const isReplaced = (table: TableName) => (entity: Entity) => overrides.has(getOverrideKey(table, entity.id))

  const reader: DocumentReader = {
    get: (table, id) => {
      const override = overrides.get(getOverrideKey(table, id))
      return override ? (override.entity as any) : below.get(table, id)
    },
    getChildIds: (table, parentId = '') => {
      if (!all.some((entry) => entry.table === table)) return below.getChildIds(table, parentId)
      const entities = below
        .getChildIds(table, parentId)
        .filter((id) => !overrides.has(getOverrideKey(table, id)))
        .map((id): Entity => below.get(table, id)!)
      const replaced = listReplaced(table, (entity) => getParentId(table, entity) === parentId)
      return sortSiblings(table, [...entities, ...replaced]).map(({ id }) => id)
    },
    getTrack: (ownerId, paramName) => {
      const track = below.getTrack(ownerId, paramName)
      const replaced = listReplaced(
        'keyframes',
        (keyframe: Keyframe) => keyframe.ownerId === ownerId && keyframe.paramName === paramName,
      )
      if (replaced.length === 0 && !track.some(isReplaced('keyframes'))) return track
      return sortSiblings('keyframes', [
        ...track.filter((keyframe) => !isReplaced('keyframes')(keyframe)),
        ...replaced,
      ]) as Keyframe[]
    },
    findClipsAt: (layerId, frame) => [
      ...below.findClipsAt(layerId, frame).filter((clip) => !isReplaced('clips')(clip)),
      ...(listReplaced(
        'clips',
        (clip: Clip) =>
          clip.layerId === layerId && clip.placedFrame <= frame && frame < clip.placedFrame + clip.durationFrames,
      ) as Clip[]),
    ],
  }
  return reader
}
