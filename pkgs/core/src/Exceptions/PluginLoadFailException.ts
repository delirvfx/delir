import { DelirException, type ErrorDetail } from './DelirException'

interface Reason extends ErrorDetail {
  reason: string[]
}

export class PluginLoadFailException extends DelirException<Reason> {}
