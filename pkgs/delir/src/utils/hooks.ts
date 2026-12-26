import type { Draft } from 'immer'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useImmer } from 'use-immer'

/** Returns a function whose identity never changes and which always calls the latest `fn` */
export const useEventCallback = <T extends (...args: any[]) => any>(fn: T): T => {
  const latestRef = useRef(fn)

  useLayoutEffect(() => {
    latestRef.current = fn
  }, [fn])

  return useCallback(((...args) => latestRef.current(...args)) as T, [])
}

type ValidationState = Record<string, string | null>
type Validator = (errors: ValidationState) => void

export const useValidation = (validator: Validator) => {
  const [errors, setErrors] = useState<ValidationState>({})

  const isValid = useEventCallback(() => {
    const nextErrors: ValidationState = {}
    validator(nextErrors)
    setErrors(nextErrors)
    return Object.values(nextErrors).every((value) => value == null)
  })

  return { errors, isValid }
}

export const useObjectState = <T extends object>(initialState: T) => {
  const [state, update] = useImmer<T>(initialState)

  const updater = useCallback((part: Partial<T> | ((draft: Draft<T>) => Partial<T>)) => {
    update((draft) => {
      Object.assign(draft, typeof part === 'function' ? part(draft) : part)
    })
  }, [])

  return [state, updater] as const
}
