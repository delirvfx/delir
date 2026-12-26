import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import semver from 'semver'
import { version as coreVersion } from '../core2/package.json'

describe('Plugins', () => {
  const packages = globSync('{.,../contrib-posteffect}/*/package.json', { cwd: import.meta.dirname }).map((path) =>
    JSON.parse(readFileSync(join(import.meta.dirname, path), 'utf8')),
  )

  it.for(packages)('$name is compliant to the current engine version', ({ engines }) => {
    expect(coreVersion).toSatisfy((version: string) => semver.satisfies(version, engines['@delirvfx/core2']))
  })
})
