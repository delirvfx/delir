import * as monaco from 'monaco-editor'
import { useEffect, useRef } from 'react'
import { Button } from '@/components/Button'
import type { ParameterTarget } from '@/domain/Editor/types'
import { useTranslation } from '@/locales'
import { useEventCallback } from '@/utils/hooks'
import { activateLibrarySet, type LibrarySetName } from '@/utils/Monaco/Monaco'

/** Editor covering the keyframe graph, used for expressions and for parameters whose value is code */
export const CodeEditor = ({
  title,
  code,
  language,
  librarySet,
  typeDefinition,
  target,
  onClose,
}: {
  title: string
  code: string
  language: string
  librarySet: LibrarySetName
  /** Variables that the code can use */
  typeDefinition: string
  target: ParameterTarget
  onClose: (code: string) => void
}) => {
  const t = useTranslation()
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const handleClose = useEventCallback(() => {
    onClose(editorRef.current!.getValue())
  })

  const activateTypes = useEventCallback(() => activateLibrarySet(librarySet, typeDefinition))

  // Recreate only when the target changes, otherwise re-rendering of the parent discards the code being typed
  useEffect(() => {
    const editor = monaco.editor.create(containerRef.current!, {
      language,
      codeLens: true,
      automaticLayout: true,
      theme: 'vs-dark',
      minimap: { enabled: false },
      // It has no provider here, and throws when the editor is disposed
      inlineSuggest: { enabled: false },
      // Names of effects are given as strings
      quickSuggestions: { other: true, comments: false, strings: true },
      value: code,
    })
    editorRef.current = editor

    const focusListener = editor.onDidFocusEditorText(activateTypes)
    editor.addAction({
      id: 'delir.save',
      label: t('keyframeEditor.save'),
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
      run: handleClose,
    })
    editor.focus()

    return () => {
      focusListener.dispose()
      // The model is disposed together, because the editor created it from `value`
      editor.dispose()
    }
  }, [target.entityId, target.paramName])

  return (
    <div className="absolute top-0 z-200 flex size-full flex-col">
      <div className="flex items-center gap-2 bg-background px-2 py-1">
        <span className="w-56 truncate">{title}</span>
        <Button $size="sm" className="h-6" onClick={handleClose}>
          {t('keyframeEditor.save')}
        </Button>
      </div>
      <div ref={containerRef} className="min-h-0 flex-1" />
    </div>
  )
}
