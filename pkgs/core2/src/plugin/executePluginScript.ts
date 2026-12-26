import * as api from './api'

const PROVIDED_MODULES: Record<string, unknown> = {
  '@delirvfx/core2/plugin': api,
  // Former names, still required by old plugins
  '@delirvfx/core': api,
  '@ragg/delir-core': api,
}

const requireProvidedModule = (request: string) => {
  if (!Object.hasOwn(PROVIDED_MODULES, request)) {
    throw new Error(`Module '${request}' is not available in plugins. Bundle it into the plugin.`)
  }
  return PROVIDED_MODULES[request]
}

/** Evaluate a CommonJS plugin script and return its `module.exports` */
export const executePluginScript = (script: string, filename: string): any => {
  const module = { exports: {} as any }

  // `sourceURL` makes the plugin debuggable by its file name in DevTools
  const run = new Function('module', 'exports', 'require', `${script}\n//# sourceURL=${encodeURI(filename)}`)
  run(module, module.exports, requireProvidedModule)

  return module.exports
}
