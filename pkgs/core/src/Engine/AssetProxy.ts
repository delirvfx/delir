import type { Asset } from '../Entity'

/** Converts a path saved in the project to a URL that is loadable in the runtime environment */
export type AssetUrlResolver = (path: string) => string

export class AssetProxy {
  get id(): string {
    return this._asset.id
  }

  /**
   * Asset file extension (without `.` prefix)
   */
  get fileType(): string {
    return this._asset.fileType
  }

  get name(): string {
    return this._asset.name
  }

  /** Loadable URL of the asset */
  get path(): string {
    return this._resolveUrl(this._asset.path)
  }

  constructor(
    private _asset: Asset,
    private _resolveUrl: AssetUrlResolver,
  ) {
    Object.seal(this)
  }
}
