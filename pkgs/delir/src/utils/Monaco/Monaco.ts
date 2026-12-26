import { expressionContextTypeDefinition } from '@delirvfx/core2'
import * as monaco from 'monaco-editor'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker'
import TypeScriptWorker from 'monaco-editor/language/typescript/ts.worker.js?worker'
import consoleTypeDefinition from './console.d.ts.txt?raw'

export type LibrarySetName = 'expressionEditor' | 'scriptEditor'

window.MonacoEnvironment = {
  getWorker: (_, label) =>
    label === 'javascript' || label === 'typescript' ? new TypeScriptWorker() : new EditorWorker(),
}

const { javascriptDefaults } = monaco.typescript

const EXTRA_LIBS = [
  { filePath: 'console.d.ts', content: consoleTypeDefinition },
  { filePath: 'ExpressionAPI.d.ts', content: expressionContextTypeDefinition },
]

const LIBRARY_SETS: Record<LibrarySetName, { lib: string[] | undefined }> = {
  // Expressions run without access to DOM, so completions must not suggest it.
  // The language service looks up its bundled libraries by file name.
  expressionEditor: { lib: ['lib.es2024.d.ts'] },
  scriptEditor: { lib: undefined },
}

/** Switch the type definitions that JavaScript editors use for completion and validation */
export const activateLibrarySet = (name: LibrarySetName) => {
  javascriptDefaults.setExtraLibs(EXTRA_LIBS)
  javascriptDefaults.setCompilerOptions({ ...javascriptDefaults.getCompilerOptions(), ...LIBRARY_SETS[name] })
}
