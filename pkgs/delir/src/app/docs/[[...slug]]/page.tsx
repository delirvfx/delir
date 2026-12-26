import type { Metadata } from 'next'
import Link from 'next/link'
import { twm } from '@/utils/tailwind'
import '../docs.css'
import { DOCUMENT_SECTIONS, DOCUMENT_SLUGS, getDocumentPath, readDocument } from '../documents'

interface Props {
  params: Promise<{ slug?: string[] }>
}

const getSlug = async (params: Props['params']) => (await params).slug?.join('/') ?? 'index'

export const dynamicParams = false

export const generateStaticParams = () =>
  DOCUMENT_SLUGS.map((slug) => ({ slug: slug === 'index' ? [] : slug.split('/') }))

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { title } = await readDocument(await getSlug(params))
  return { title: `${title} | Delir` }
}

export default async function Page({ params }: Props) {
  const currentSlug = await getSlug(params)
  const { html } = await readDocument(currentSlug)
  const sections = await Promise.all(
    DOCUMENT_SECTIONS.map(async ({ title, slugs }) => ({
      title,
      links: await Promise.all(slugs.map(async (slug) => ({ slug, title: (await readDocument(slug)).title }))),
    })),
  )

  return (
    <div data-selectable className="flex h-full flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <nav className="flex-none border-border bg-background-dark p-5 text-sm max-md:order-last max-md:border-t md:w-60 md:overflow-y-auto md:border-r">
        <Link href="/" className="mb-5 inline-block text-link hover:underline">
          Delirを開く
        </Link>
        {sections.map(({ title, links }) => (
          <section key={title} className="mb-5">
            <h2 className="mb-1 text-xs font-semibold text-muted-foreground/70">{title}</h2>
            <ul>
              {links.map(({ slug, title }) => (
                <li key={slug}>
                  <Link
                    href={getDocumentPath(slug)}
                    aria-current={slug === currentSlug ? 'page' : undefined}
                    className={twm(
                      '-mx-2 block rounded px-2 py-1 hover:bg-muted-hover',
                      slug === currentSlug && 'bg-accent text-accent-foreground hover:bg-accent',
                    )}
                  >
                    {title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      {/* Remounted on moving between documents, to begin at its top */}
      <main key={currentSlug} className="min-w-0 flex-none md:flex-1 md:overflow-y-auto">
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: converted from the documents in this repository */}
        <article className="document mx-auto max-w-3xl p-6 md:p-10" dangerouslySetInnerHTML={{ __html: html }} />
      </main>
    </div>
  )
}
