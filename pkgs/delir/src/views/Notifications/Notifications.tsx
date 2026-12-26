import { UserCodeException } from '@delirvfx/core2/exceptions'
import { useEffect, useRef } from 'react'
import { useSnapshot } from 'valtio'
import { Toast } from '@/components/Toast'
import { delir } from '@/domain/delir'
import { editorState } from '@/domain/Editor/editorState'
import { notify, removeNotification } from '@/domain/Editor/operations'
import { usePreviewState } from '@/hooks/usePreviewState'
import { useTranslation } from '@/locales'

const MAX_VISIBLE_TOASTS = 5

export const Notifications = () => (
  <Toast.Provider limit={MAX_VISIBLE_TOASTS}>
    <Toast.Portal>
      <Toast.Viewport className="right-4 left-auto translate-x-0">
        <ToastList />
      </Toast.Viewport>
    </Toast.Portal>
    <NotificationSync />
    <PreviewErrorReporter />
    <EffectErrorReporter />
  </Toast.Provider>
)

const ToastList = () => {
  const { toasts } = Toast.useToastManager<{ detail?: string }>()

  return toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} className="rounded-xl">
      {/* Dragging over the texts selects them, instead of swiping the toast away */}
      <Toast.Content data-selectable data-base-ui-swipe-ignore>
        <Toast.Title />
        <Toast.Description className="whitespace-pre-wrap" />
        {toast.data?.detail && (
          <pre className="mt-1 max-h-48 overflow-auto rounded bg-background-dark p-2 text-xs leading-snug text-foreground">
            {toast.data.detail}
          </pre>
        )}
      </Toast.Content>
      <Toast.Close />
    </Toast.Root>
  ))
}

/** Reflects notifications of `editorState` into toasts */
const NotificationSync = () => {
  const { add, close } = Toast.useToastManager()
  const shownIds = useRef(new Set<string>())

  const { notifications } = useSnapshot(editorState)

  useEffect(() => {
    const entryIds = new Set(notifications.map(({ id }) => id))

    for (const id of shownIds.current) {
      if (entryIds.has(id)) continue
      shownIds.current.delete(id)
      close(id)
    }

    for (const { id, title, message, detail, level, timeout } of notifications) {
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
          // Already removed from the state when it is closed by the state
          if (shownIds.current.delete(id)) removeNotification(id)
        },
      })
    }
  }, [notifications])

  return null
}

/** Notifies errors in the code of the user while they occur in the preview */
const PreviewErrorReporter = () => {
  const t = useTranslation()
  const { error } = usePreviewState()
  const userCodeError = error instanceof UserCodeException ? error : null
  const { type, entityId, paramName } = userCodeError?.location ?? {}
  const message = userCodeError?.message

  // Every drawing makes another error object, so the contents tell whether it is the same error
  useEffect(() => {
    if (!type || !entityId) return

    const id = ['user-code-exception', type, entityId, paramName, message].join(':')
    notify({
      id,
      title: t('notifications.userCodeError'),
      message: `In ${type}#${entityId.slice(0, 4)}`,
      detail: message,
      level: 'error',
    })
    return () => removeNotification(id)
  }, [type, entityId, paramName, message])

  useEffect(() => {
    if (error && !userCodeError) console.error(error)
  }, [error, userCodeError])

  return null
}

/** Notifies effects that are skipped in the preview because they failed */
const EffectErrorReporter = () => {
  const t = useTranslation()
  const { effectErrors } = usePreviewState()
  const notifiedIds = useRef(new Set<string>())

  useEffect(() => {
    for (const [effectId, error] of effectErrors) {
      if (notifiedIds.current.has(effectId)) continue
      notifiedIds.current.add(effectId)
      const processor = delir.entities.get('effects', effectId)?.processor
      const plugin = delir.getPlugins().find(({ id }) => id === processor)
      notify({
        id: `effect-error:${effectId}`,
        title: t('notifications.effectSkipped'),
        message: plugin?.name ?? processor,
        detail: error,
        level: 'error',
      })
    }

    for (const effectId of notifiedIds.current) {
      if (effectErrors.has(effectId)) continue
      notifiedIds.current.delete(effectId)
      removeNotification(`effect-error:${effectId}`)
    }
  }, [effectErrors])

  return null
}
