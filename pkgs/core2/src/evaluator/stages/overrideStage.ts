import type { DocumentEvaluator } from '../DocumentEvaluatorStack'
import type { EntityOverrides } from '../overlayDocument'

export const OVERRIDE_STAGE_ID = 'override'

/** Shows entities being edited, such as clips during a drag */
export const overrideStage: DocumentEvaluator<EntityOverrides | null> = {
  id: OVERRIDE_STAGE_ID,
  priority: 300,
  overrideEntities: (state) => state ?? new Map(),
}
