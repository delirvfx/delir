import semver from 'semver'
import { z } from 'zod'
import { version as engineVersion } from '../../package.json'
import { PluginLoadFailException } from '../exceptions'
import type { AnyParameterTypeDescriptor } from '../params/TypeDescriptor'
import { EFFECT_ABI_VERSION } from './GPUEffectHost'
import type { EffectClass, EffectRuntime } from './effects'
import { executePluginScript } from './executePluginScript'

const ENGINE_NAME = '@delirvfx/core2'
/** Plugins for the old engine work as long as they supported its last version */
const LEGACY_ENGINE_NAME = '@delirvfx/core'
const LAST_LEGACY_VERSION = '0.12.0'

const isCompatible = (engines: Record<string, unknown>) => {
  const { [ENGINE_NAME]: range, [LEGACY_ENGINE_NAME]: legacyRange } = engines as Record<string, string | undefined>
  if (range !== undefined) return semver.satisfies(engineVersion, range)
  return legacyRange !== undefined && semver.satisfies(LAST_LEGACY_VERSION, legacyRange)
}

const packageJsonSchema = z.looseObject({
  name: z.string().min(1),
  version: z.string().refine((version) => semver.valid(version), 'Invalid semantic version'),
  main: z.string().optional(),
  engines: z
    .looseObject({ [ENGINE_NAME]: z.string().optional(), [LEGACY_ENGINE_NAME]: z.string().optional() })
    .refine(isCompatible, `Not compatible to the current version (${engineVersion})`),
  delir: z
    .looseObject({
      name: z.string().min(1),
      type: z.literal('post-effect'),
      runtime: z.enum(['worker', 'webgpu', 'external']).optional(),
      abi: z.int().optional(),
    })
    .refine(({ runtime, abi }) => runtime !== 'webgpu' || abi === EFFECT_ABI_VERSION, {
      path: ['abi'],
      message: `Effects drawing with WebGPU have to support ABI version ${EFFECT_ABI_VERSION}`,
    }),
})

export type PluginPackageJson = z.infer<typeof packageJsonSchema>

/** Plugin as data that can be sent to workers */
export interface PluginSource {
  packageJson: PluginPackageJson
  script: string
  /** Shown in the developer tools */
  filename: string
}

export interface PluginSummary {
  id: string
  name: string
  runtime: EffectRuntime
}

interface PluginEntry extends PluginSummary {
  class: EffectClass
  parameters: AnyParameterTypeDescriptor[]
}

/** Effect plugins evaluated in the current thread */
export class PluginRegistry {
  private readonly entries = new Map<string, PluginEntry>()

  /** Evaluate a plugin. Replaces the one of the same name. */
  public register({ packageJson, script, filename }: PluginSource) {
    const { data, error } = packageJsonSchema.safeParse(packageJson)
    if (error) {
      throw new PluginLoadFailException(`Invalid package.json of ${packageJson?.name ?? filename}`, {
        reason: error.issues.map(({ path, message }) => `${path.join('.')}: ${message}`),
      })
    }

    const exports = executePluginScript(script, filename)
    const effectClass: EffectClass = exports.default ?? exports
    this.entries.set(data.name, {
      id: data.name,
      name: data.delir.name,
      runtime: data.delir.runtime ?? 'main',
      class: effectClass,
      parameters: effectClass.provideParameters().properties,
    })
  }

  public get(id: string): PluginEntry | null {
    return this.entries.get(id) ?? null
  }

  public getSummaries(): PluginSummary[] {
    return [...this.entries.values()].map(({ id, name, runtime }) => ({ id, name, runtime }))
  }
}
