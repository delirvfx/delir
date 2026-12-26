import { decode, encode } from '@msgpack/msgpack'
import type { ProjectData } from '../document/schema'
import { TABLE_NAMES } from '../document/schema'
import { convertLegacyProject, isLegacyProject } from './legacy/convertLegacyProject'

const FORMAT = 'delir-project'
const SCHEMA_VERSION = 1

/** Files contained in a project package, by the ID of assets */
export type PackedAssets = Record<string, { fileName: string; tmpName: string }>

export interface ProjectFile {
  data: ProjectData
  /** Present only in project packages */
  packedAssets: PackedAssets | null
}

export interface EncodeOptions {
  /** Paths to write instead of the current ones, by the ID of assets */
  assetPaths?: Record<string, string>
  packedAssets?: PackedAssets
}

export const encodeProjectFile = (data: ProjectData, { assetPaths = {}, packedAssets }: EncodeOptions = {}) =>
  encode({
    format: FORMAT,
    schemaVersion: SCHEMA_VERSION,
    project: { ...data, assets: replacePaths(data.assets, assetPaths) },
    assets: packedAssets ?? null,
  })

export const decodeProjectFile = (bytes: Uint8Array): ProjectFile => {
  const file = decode(bytes) as any
  const packedAssets = file?.assets ?? null

  if (isLegacyProject(file?.project)) return { data: convertLegacyProject(file.project), packedAssets }
  if (file?.format !== FORMAT) throw new Error('The file is not a project of Delir')
  if (file.schemaVersion > SCHEMA_VERSION) {
    throw new Error('The project was saved by a newer version of Delir. Update Delir to open it.')
  }

  const { project } = file
  return {
    data: Object.fromEntries(TABLE_NAMES.map((name) => [name, project[name] ?? []])) as unknown as ProjectData,
    packedAssets,
  }
}

export const replacePaths = (assets: ProjectData['assets'], paths: Record<string, string>): ProjectData['assets'] =>
  assets.map((asset) => (Object.hasOwn(paths, asset.id) ? { ...asset, path: paths[asset.id] } : asset))
