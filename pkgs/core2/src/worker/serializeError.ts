import { RenderingFailedException, UserCodeException, type UserCodeLocation } from '../exceptions'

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
