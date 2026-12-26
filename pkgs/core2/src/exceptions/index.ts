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

/** Error as plain data, to be sent between threads */
export interface SerializedError {
  message: string
  stack?: string
  location?: UserCodeLocation
}

export const serializeError = (error: unknown): SerializedError => {
  if (!(error instanceof Error)) return { message: String(error) }
  return {
    message: error.message,
    stack: error.stack,
    location: error instanceof UserCodeException ? error.location : undefined,
  }
}

export const deserializeError = ({ message, stack, location }: SerializedError): Error => {
  const error = location
    ? new UserCodeException(message, { sourceError: new Error(message), location })
    : new RenderingFailedException(message)
  error.stack = stack
  return error
}
