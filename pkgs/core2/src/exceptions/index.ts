export class DelirException extends Error {}

export class PluginLoadFailException extends DelirException {
  constructor(
    message: string,
    public readonly detail: { reason: string[] } = { reason: [] },
  ) {
    super(message)
  }
}

export class EffectPluginMissingException extends DelirException {}

export class RenderingFailedException extends DelirException {}

export interface UserCodeLocation {
  type: 'clip' | 'effect'
  entityId: string
  paramName: string
}

/** Failure of code written by the user, such as expressions and shaders */
export class UserCodeException extends DelirException {
  public readonly sourceError: Error
  public readonly location: UserCodeLocation

  constructor(message: string, { sourceError, location }: { sourceError: Error; location: UserCodeLocation }) {
    super(message)
    this.sourceError = sourceError
    this.location = location
  }
}
