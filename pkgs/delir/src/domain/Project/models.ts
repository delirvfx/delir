import * as Delir from '@delirvfx/core'

const effectReplaceMap: { [oldName: string]: string } = {
  '@ragg/delir-posteffect-color-slider': '@delirvfx/posteffect-color-slider',
  '@ragg/delir-posteffect-numeric-slider': '@delirvfx/posteffect-numeric-slider',
  '@ragg/delir-posteffect-the-world': '@delirvfx/posteffect-the-world',
}

/** Mutates and returns the project, because entities are class instances that immer can't draft */
export const migrateProject = (project: Delir.Entity.Project): Delir.Entity.Project => {
  Delir.MigrationHelper.walkEffects(project, (effect) => {
    effect.processor = effectReplaceMap[effect.processor] ?? effect.processor
  })

  return project
}
