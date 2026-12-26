import { createContext, Fragment, type ReactNode, use, useCallback, useState } from 'react'
import { v4 as uuid } from 'uuid'

interface MountModal {
  <T>(factory: (resolve: (result: T) => void) => ReactNode): Promise<T>
}

const ModalContext = createContext<MountModal | null>(null)

export const useModalMounter = () => {
  const mountModal = use(ModalContext)
  if (!mountModal) throw new Error('useModalMounter must be used in ModalOwner')
  return { mountModal }
}

/** Lets descendants open a modal and await its result. Modals draw themselves with `Dialog`. */
export const ModalOwner = ({ children }: { children: ReactNode }) => {
  const [modals, setModals] = useState<ReadonlyMap<string, ReactNode>>(new Map())

  const mountModal = useCallback<MountModal>((factory) => {
    const { promise, resolve } = Promise.withResolvers<any>()
    const modalId = uuid()

    const modal = factory((result) => {
      resolve(result)
      setModals((modals) => new Map([...modals].filter(([id]) => id !== modalId)))
    })
    setModals((modals) => new Map(modals).set(modalId, modal))

    return promise
  }, [])

  return (
    <ModalContext value={mountModal}>
      {children}
      {[...modals].map(([id, modal]) => (
        <Fragment key={id}>{modal}</Fragment>
      ))}
    </ModalContext>
  )
}
