import type * as Delir from '@delirvfx/core'
import type { OperationContext } from '@fleur/fleur'

import { EditorActions } from '../../Editor/actions'
import type { Command } from '../../History/HistoryStore'
import { ProjectActions } from '../actions'

export class ModifyClipExpressionCommand implements Command {
  constructor(
    private targetClipId: string,
    private paramName: string,
    private previousValue: Delir.Values.Expression | null,
    private nextValue: Delir.Values.Expression,
  ) {}

  public undo(context: OperationContext) {
    this.focusToChangedParam(context)

    context.dispatch(ProjectActions.modifyClipExpression, {
      targetClipId: this.targetClipId,
      targetParamName: this.paramName,
      expression: this.previousValue,
    })
  }

  public redo(context: OperationContext) {
    this.focusToChangedParam(context)

    context.dispatch(ProjectActions.modifyClipExpression, {
      targetClipId: this.targetClipId,
      targetParamName: this.paramName,
      expression: this.nextValue,
    })
  }

  private focusToChangedParam(context: OperationContext) {
    context.dispatch(EditorActions.changeActiveParam, {
      target: {
        type: 'clip',
        entityId: this.targetClipId,
        paramName: this.paramName,
      },
    })
  }
}
