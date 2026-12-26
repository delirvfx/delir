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

const entries = [...urls].map(([name, url]) => ({ name, url })).sort((a, b) => a.name.localeCompare(b.name))
await writeFile(outFile, `${JSON.stringify(entries, null, 2)}\n`)
