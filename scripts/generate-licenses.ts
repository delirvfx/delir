import { glob, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const outFile = join(root, 'pkgs/delir/src/modals/AboutModal/licenses.json')

interface PackageJson {
  homepage?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

const readJson = async (path: string): Promise<PackageJson> => JSON.parse(await readFile(path, 'utf8'))

/** Read the names of the crates that a crate depends on */
const readCrateNames = async (crateDir: string) => {
  const manifest = await readFile(join(crateDir, 'Cargo.toml'), 'utf8')
  const [, section = ''] = manifest.match(/^\[dependencies\]\n((?:.+\n)*)/m) ?? []
  return [...section.matchAll(/^([\w-]+) *=/gm)].map(([, name]) => name)
}

const urls = new Map<string, string>()

for await (const file of glob('{.,pkgs/{core2,core-ui,delir,deream,post-effect-plugins}}/package.json', {
  cwd: root,
})) {
  const packageDir = join(root, file, '..')
  const { dependencies, devDependencies } = await readJson(join(root, file))

  for (const [name, version] of Object.entries({ ...dependencies, ...devDependencies })) {
    if (version.startsWith('workspace:')) continue

    const { homepage } = await readJson(join(packageDir, 'node_modules', name, 'package.json'))
    urls.set(name, homepage ?? `https://www.npmjs.com/package/${name}`)
  }
}

// Included in `openfx-host`
urls.set('ec-extension-ofx', 'https://github.com/glumbis/ec-extension-ofx')
urls.set('OpenFX', 'https://github.com/AcademySoftwareFoundation/openfx')
for (const name of await readCrateNames(join(root, 'pkgs/openfx-host')))
  urls.set(name, `https://crates.io/crates/${name}`)

const entries = [...urls].map(([name, url]) => ({ name, url })).sort((a, b) => a.name.localeCompare(b.name))
await writeFile(outFile, `${JSON.stringify(entries, null, 2)}\n`)
