import { join } from 'pathe'
import { isElectron } from './runtime'

/** Where the app keeps its own files */
export const appPaths = isElectron
  ? { preference: join(native.app.paths.userData, 'preferences.json'), temp: native.app.paths.temp }
  : { preference: '/preferences.json', temp: '/temp' }
