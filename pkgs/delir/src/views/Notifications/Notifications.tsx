import { useFleurContext, useStore } from '@fleur/react'
import { useEffect, useRef } from 'react'
import { Toast } from '@/components/Toast'
import EditorStore from '@/domain/Editor/EditorStore'
import * as EditorOps from '@/domain/Editor/operations'
import RendererStore from '@/domain/Renderer/RendererStore'
import { useTranslation } from '@/locales'

const USER_CODE_EXCEPTION_ID = 'user-code-exception'

const MAX_VISIBLE_TOASTS = 5

export const Notifications = () => (
  <Toast.Provider limit={MAX_VISIBLE_TOASTS}>
    <Toast.Portal>
      <Toast.Viewport className="right-4 left-auto translate-x-0">
        <ToastList />
      </Toast.Viewport>
    </Toast.Portal>
    <NotificationSync />
  </Toast.Provider>
)

const ToastList = () => {
  const { toasts } = Toast.useToastManager<{ detail?: string }>()

  return toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} className="rounded-xl">
      <Toast.Content>
        <Toast.Title data-selectable />
        <Toast.Description data-selectable className="whitespace-pre-wrap" />
        {toast.data?.detail && (
          <pre
            data-selectable
            className="mt-1 max-h-48 overflow-auto rounded bg-background-dark p-2 text-xs leading-snug text-foreground"
          >
            {toast.data.detail}
          </pre>
        )}
      </Toast.Content>
      <Toast.Close />
    </Toast.Root>
  ))
}

/** Reflects notifications of the store into toasts */
const NotificationSync = () => {
  const t = useTranslation()
  const { executeOperation } = useFleurContext()
  const { add, close } = Toast.useToastManager()
  const shownIds = useRef(new Set<string>())

  const { entries, userCodeException } = useStore((getStore) => ({
    entries: getStore(EditorStore).getState().notifications,
    userCodeException: getStore(RendererStore).getUserCodeException(),
  }))

  useEffect(() => {
    const entryIds = new Set(entries.map(({ id }) => id))

    for (const id of shownIds.current) {
      if (entryIds.has(id)) continue
      shownIds.current.delete(id)
      close(id)
    }

    for (const { id, title, message, detail, level, timeout } of entries) {
      if (shownIds.current.has(id)) continue
      shownIds.current.add(id)

      add({
        id,
        title,
        description: message,
        type: level,
        // 0 keeps the toast until it is closed by the user
        timeout: timeout ?? 0,
        priority: level === 'error' ? 'high' : 'low',
        data: { detail },
        onClose: () => {
          // Already removed from the store when it is closed by the store
          if (shownIds.current.delete(id)) executeOperation(EditorOps.removeNotification, { id })
        },
      })
    }
  }, [entries])

  useEffect(() => {
    if (!userCodeException) {
      if (shownIds.current.has(USER_CODE_EXCEPTION_ID)) {
        executeOperation(EditorOps.removeNotification, { id: USER_CODE_EXCEPTION_ID })
      }
      return
    }

    const { location, message } = userCodeException
    executeOperation(EditorOps.notify, {
      id: USER_CODE_EXCEPTION_ID,
      title: t('notifications.userCodeError'),
      message: `In ${location.type}#${location.entityId.slice(0, 4)}`,
      detail: message,
      level: 'error',
    })
  }, [userCodeException])

  return null
}
