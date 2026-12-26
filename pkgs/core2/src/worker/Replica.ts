import { DelirDocument } from '../document/DelirDocument'
import { createEvaluatorStack } from '../evaluator/createEvaluatorStack'
import type { DocumentEvaluatorStack } from '../evaluator/DocumentEvaluatorStack'
import { PluginRegistry } from '../plugin/PluginRegistry'
import type { ReplicaMessage } from './messages'

/** Read-only copy of the document in a worker, with what is needed to evaluate it */
export class Replica {
  public readonly document = new DelirDocument()
  public readonly plugins = new PluginRegistry()
  public readonly evaluators: DocumentEvaluatorStack
  private assetUrls: Record<string, string> = {}

  constructor() {
    this.evaluators = createEvaluatorStack(
      this.document,
      (id) => {
        const asset = this.document.get('assets', id)
        return asset && { id, name: asset.name, fileType: asset.fileType, path: this.assetUrls[id] }
      },
      (processor) => this.plugins.get(processor)?.parameters ?? null,
    )
  }

  /** Returns false when the message isn't about the replica */
  public receive(message: ReplicaMessage | { type: string }): message is ReplicaMessage {
    const replicaMessage = message as ReplicaMessage
    switch (replicaMessage.type) {
      case 'update':
        this.document.applyUpdate(replicaMessage.update)
        return true
      case 'setEvaluatorState':
        this.evaluators.setState(replicaMessage.evaluatorId, replicaMessage.state)
        return true
      case 'setAssetUrls':
        this.assetUrls = replicaMessage.urls
        return true
      case 'registerPlugins':
        for (const plugin of replicaMessage.plugins) this.plugins.register(plugin)
        return true
      default:
        return false
    }
  }
}
