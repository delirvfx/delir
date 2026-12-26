import type { OperationContext } from '@fleur/fleur'
import type { Command } from './HistoryStore'

export class HistoryGroup implements Command {
  constructor(private commands: Command[]) {}

  public undo(context: OperationContext) {
    for (const command of this.commands) {
      command.undo(context)
    }
  }

  public redo(context: OperationContext) {
    for (const command of this.commands) {
      command.redo(context)
    }
  }
}
