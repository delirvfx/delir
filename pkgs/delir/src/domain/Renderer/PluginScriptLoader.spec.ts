import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as Delir from '@delirvfx/core'
import { executePluginScript } from './PluginScriptLoader'

describe('executePluginScript', () => {
  const load = (name: string) => {
    const path = join(import.meta.dirname, 'specFixtures', name)
    return executePluginScript(readFileSync(path, 'utf8'), path)
  }

  it('Should run without error', () => {
    expect(load('PostEffectPlugin.js')).toMatchObject({ default: expect.any(Function) })
  })

  it.each(['@delirvfx/core', '@ragg/delir-core'])('Should provide `%s`', (name) => {
    expect(executePluginScript(`module.exports = require('${name}')`, 'test.js')).toBe(Delir)
  })

  it('Should throw on requiring a module that is not provided', () => {
    expect(() => executePluginScript(`require('fs')`, 'test.js')).toThrow(/not available/)
  })

  it('Can use specified global variables', () => {
    expect(() => load('globals.js')).not.toThrow()
  })
})
