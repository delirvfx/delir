import type { ExternalEffectPorts } from '@delirvfx/core2/plugin'
import { isElectron } from './runtime'

/** Load the OpenFX plugins installed in the system. Browsers can't run them. */
export const loadOpenFxPlugins = async () => (isElectron ? native.openfx.loadPlugins() : { plugins: [], errors: [] })

/** Connect a worker of the engine with where OpenFX plugins run */
const connect = (): ExternalEffectPorts => {
  const requests = new MessageChannel()
  const responses = new MessageChannel()
  // Ports can't be passed through `native`, so the preload script listens to this message
  window.postMessage('openfx:connect', location.origin, [requests.port2, responses.port2])
  return { requests: requests.port1, responses: responses.port1 }
}

export const connectExternalEffects = isElectron ? connect : undefined
