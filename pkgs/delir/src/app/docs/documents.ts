import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { marked } from 'marked'

/** Files in `docs`, in the order of the table of contents */
export const DOCUMENT_SECTIONS: { title: string; slugs: string[] }[] = [
  { title: 'Delir', slugs: ['index', 'changelog'] },
  {
    title: '使い方',
    slugs: ['usage/window', 'usage/preview', 'usage/clip', 'usage/p5js', 'usage/expression', 'usage/plugin'],
  },
  {
    title: 'プラグイン開発',
    slugs: [
      'plugin/getting-started',
      'plugin/package-json',
      'plugin/parameters',
      'plugin/webgpu',
      'plugin/canvas',
      'plugin/examples',
    ],
  },
]

export const DOCUMENT_SLUGS = DOCUMENT_SECTIONS.flatMap(({ slugs }) => slugs)

export const getDocumentPath = (slug: string) => (slug === 'index' ? '/docs' : `/docs/${slug}`)

/** Read a document. It runs only while the pages are exported. */
export const readDocument = async (slug: string): Promise<{ title: string; html: string }> => {
  const markdown = await readFile(join(process.cwd(), 'docs', `${slug}.md`), 'utf8')
  const title = /^# (.+)$/m.exec(markdown)?.[1]
  if (!title) throw new Error(`docs/${slug}.md has no title`)
  return { title, html: await marked.parse(markdown) }
}
