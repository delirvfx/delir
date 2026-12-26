import { createId } from '../../document/id'
import { createOrderSequence } from '../../document/order'
import {
  createEmptyProjectData,
  type EntityByTable,
  type KeyframeCurve,
  LINEAR_CURVE,
  type ProjectData,
  type TableName,
} from '../../document/schema'

const RENAMED_EFFECTS: Record<string, string> = {
  '@ragg/delir-posteffect-color-slider': '@delirvfx/posteffect-color-slider',
  '@ragg/delir-posteffect-numeric-slider': '@delirvfx/posteffect-numeric-slider',
  '@ragg/delir-posteffect-the-world': '@delirvfx/posteffect-the-world',
}

const toPoints = ([x1, y1]: number[], [x2, y2]: number[] = [1, 1]): [number, number, number, number] => [x1, y1, x2, y2]

/** Whether the value is a project saved by the versions before core2, which wrapped entities with their class names */
export const isLegacyProject = (value: any): boolean => value?.__type === 'entity:Project'

/** Convert a project of the versions 2017091401 and 2019052601 */
export const convertLegacyProject = (file: unknown): ProjectData => {
  const project = unwrap(file)
  const data = createEmptyProjectData()
  const usedIds = new Set<string>()

  const put = <T extends TableName>(table: T, entity: EntityByTable[T]): string => {
    // Same IDs would overwrite each other in a table
    const id = entity.id && !usedIds.has(`${table}/${entity.id}`) ? entity.id : createId()
    usedIds.add(`${table}/${id}`)
    data[table].push({ ...entity, id } as any)
    return id
  }
  const putAll = (list: any[], putOne: (item: any, order: string) => void) => {
    const orders = createOrderSequence(list.length)
    list.forEach((item, index) => putOne(item, orders[index]))
  }
  const putKeyframes = (ownerId: string, keyframes: Record<string, any[]> = {}) => {
    for (const [paramName, list] of Object.entries(keyframes)) {
      const track = list.toSorted((a, b) => a.frameOnClip - b.frameOnClip)
      track.forEach(({ id, value = null, frameOnClip, easeOutParam = [0, 0] }, index) => {
        // A curve was saved separately on the keyframes at its both ends
        const next = track[index + 1]
        const curve: KeyframeCurve = next
          ? { type: 'bezier', points: toPoints(easeOutParam, next.easeInParam) }
          : LINEAR_CURVE
        put('keyframes', { id, ownerId, paramName, value, frameOnClip, curve })
      })
    }
  }

  putAll(project.assets, ({ id, name, fileType, path }, order) => {
    put('assets', { id, order, name, fileType, path: repairPath(path) })
  })
  putAll(project.compositions, ({ layers, project: _, ...composition }, order) => {
    const compositionId = put('compositions', { ...composition, order })
    putAll(layers, ({ id, name, clips }, order) => {
      const layerId = put('layers', { id, compositionId, order, name })
      for (const { effects, keyframes, expressions = {}, ...clip } of clips) {
        const clipId = put('clips', {
          id: clip.id,
          layerId,
          renderer: clip.renderer,
          placedFrame: clip.placedFrame,
          durationFrames: clip.durationFrames,
          expressions,
        })
        putKeyframes(clipId, keyframes)
        putAll(effects, ({ id, processor, referenceName = null, expressions = {}, keyframes }, order) => {
          const effect = { id, clipId, order, processor: RENAMED_EFFECTS[processor] ?? processor }
          putKeyframes(put('effects', { ...effect, referenceName, expressions }), keyframes)
        })
      }
    })
  })
  return data
}

/**
 * The oldest version saved paths without a scheme, and the later ones added `file://` on every opening
 * of such a project. So the version number doesn't tell whether a path has the scheme.
 */
const repairPath = (path: string) =>
  /^(?!file:)[a-z][a-z-]*:\/\//.test(path) ? path : `file://${path.replace(/^(file:\/\/)+/, '')}`

const unwrap = (node: any): any => {
  if (Array.isArray(node)) return node.map(unwrap)
  if (node === null || typeof node !== 'object') return node

  const value = node.__type ? node.__value : node
  switch (node.__type) {
    case 'value:ColorRGB':
      return { type: 'rgb', r: value._red, g: value._green, b: value._blue }
    case 'value:ColorRGBA':
      return { type: 'rgba', r: value._red, g: value._green, b: value._blue, a: value._alpha }
    case 'value:AssetPointer':
      return { type: 'asset', assetId: value.assetId }
    case 'value:Expression':
      return { type: 'expression', language: value.language, code: value.code }
  }
  // Some versions saved references to assets without a class
  if (!node.__type && typeof value.assetId === 'string') return { type: 'asset', assetId: value.assetId }
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, unwrap(child)]))
}
