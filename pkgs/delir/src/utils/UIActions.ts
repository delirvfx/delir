import { delir } from '@/domain/delir'
import * as EditorOps from '../domain/Editor/operations'
import { GlobalEvent, GlobalEvents } from '../views/AppView/GlobalEvents'

const isSelectionInputElement = (el: Element) => {
  return (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) && el.selectionStart !== el.selectionEnd
}

export const uiActionCopy = () => {
  const { activeElement } = document

  if (isSelectionInputElement(activeElement!)) {
    document.execCommand('copy')
  } else {
    GlobalEvents.emit(GlobalEvent.copyViaApplicationMenu, {})
  }
}

export const uiActionCut = () => {
  const { activeElement } = document

  if (isSelectionInputElement(activeElement!)) {
    document.execCommand('cut')
  } else {
    GlobalEvents.emit(GlobalEvent.cutViaApplicationMenu, {})
  }
}

export const uiActionPaste = () => {
  const { activeElement } = document

  if (activeElement instanceof HTMLInputElement || activeElement instanceof HTMLTextAreaElement) {
    document.execCommand('paste')
  } else {
    GlobalEvents.emit(GlobalEvent.pasteViaApplicationMenu, {})
  }
}

export const uiActionTogglePreview = () => {
  const { preview } = delir

  if (preview.getState().isPlaying) {
    preview.pause()
  } else {
    preview.play()
  }
}

/** Move from the shown frame. Nothing happens while playing. */
export const uiActionSeekBy = (frames: number) => {
  delir.preview.seek(delir.preview.getFrame() + frames)
}

export const uiActionUndo = () => {
  const { activeElement } = document

  if (isSelectionInputElement(activeElement!)) {
    document.execCommand('undo')
  } else {
    EditorOps.undo()
  }
}

export const uiActionRedo = () => {
  const { activeElement } = document

  if (isSelectionInputElement(activeElement!)) {
    document.execCommand('redo')
  } else {
    EditorOps.redo()
  }
}
