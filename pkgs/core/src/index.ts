import * as Engine from './Engine'
import * as Exceptions from './Exceptions'
import * as PluginSupport from './PluginSupport'
import * as Values from './Values'

import type { ParamType } from './Engine'
import type { EffectPreRenderContext } from './Engine/RenderContext/EffectPreRenderContext'
import type { EffectRenderContext } from './Engine/RenderContext/EffectRenderContext'
import PluginBase from './PluginSupport/PluginBase'
import PluginRegistry from './PluginSupport/PluginRegistry'
import PostEffectBase from './PluginSupport/PostEffectBase'
import Type, { type AnyParameterTypeDescriptor, TypeDescriptor } from './PluginSupport/TypeDescriptor'

import * as KeyframeCalcurator from './Engine/KeyframeCalcurator'
import * as Exporter from './Exporter'
import * as MigrationHelper from './Migration/MigrationHelper'
import ProjectMigrator from './Migration/ProjectMigrator'

import * as Entity from './Entity'
import { version } from '../package.json'

export {
  // Core (Namaspaces)
  Entity,
  Engine,
  PluginSupport,
  Exceptions,
  Values,
  // Plugins
  Type,
  TypeDescriptor,
  PluginBase,
  PostEffectBase,
  PluginRegistry,
  // import shorthand
  KeyframeCalcurator,
  ProjectMigrator,
  MigrationHelper,
  Exporter,
  version,
}
export type { AnyParameterTypeDescriptor, EffectPreRenderContext, EffectRenderContext, ParamType }
