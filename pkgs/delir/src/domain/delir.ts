import { Delir } from '@delirvfx/core2'
import { DelirUI } from '@delirvfx/core-ui'
import { assetFile } from '@/infra/assetFile'
import { connectExternalEffects } from '@/infra/openfx'

/** The project being edited. Available after `initializeDelir`. */
export let delir: Delir
export let delirUI: DelirUI

/** Fails when WebGPU is not available */
export const initializeDelir = async () => {
  delir = await Delir.create({ resolveAssetUrl: assetFile.resolveUrl, connectExternalEffects })
  delirUI = await DelirUI.create(delir)
}
