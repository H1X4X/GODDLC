import { ExternalLink, FileText } from 'lucide-react'
import { Link } from 'react-router'

import { getDeckSources, SOURCE_DOCS, sourcePageImage, sourcePageUrl, type SourceRef } from '../../shared/sources'
import { useI18n } from '../lib/i18n'

function SourceCard({ source }: { source: SourceRef }) {
  const { t } = useI18n()
  const doc = SOURCE_DOCS[source.doc]
  return (
    <a
      href={sourcePageUrl(source)}
      target="_blank"
      rel="noreferrer"
      className="group flex gap-3 rounded-card bg-surface p-3 shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-pop"
    >
      <span className="relative block h-[104px] w-[76px] shrink-0 overflow-hidden rounded-[10px] border border-line bg-surface-2">
        <img
          src={sourcePageImage(source)}
          alt={`${doc.short} — page ${source.page}`}
          loading="lazy"
          className="size-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-between">
        <span>
          <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-accent">
            <FileText className="size-3.5 shrink-0" />
            <span className="truncate">{doc.short}</span>
            <span className="shrink-0 text-faint">· p. {source.page}</span>
          </span>
          <span className="mt-1.5 block text-[13px] font-semibold leading-snug">{source.label}</span>
        </span>
        <span className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-medium text-muted group-hover:text-accent">
          {t('Open PDF page')}
          <ExternalLink className="size-3" />
        </span>
      </span>
    </a>
  )
}

// Screenshot-style references from the course and TD PDFs, shown at the top
// of each deck. Clicking a page opens the bundled PDF at that exact page.
export function SourceReferences({ title }: { title: string }) {
  const { t } = useI18n()
  const sources = getDeckSources(title)
  if (sources.course.length === 0 && sources.exercises.length === 0) return null
  return (
    <section className="mt-8" aria-labelledby="deck-sources">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="deck-sources" className="text-[14px] font-semibold text-muted">
          {t('Course & TD pages')}
        </h2>
        <Link to="/sources" className="text-[12.5px] font-medium text-accent hover:text-accent-deep">
          {t('All course PDFs →')}
        </Link>
      </div>
      {sources.course.length > 0 && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sources.course.map((source) => (
            <SourceCard key={`${source.doc}-${source.page}-${source.label}`} source={source} />
          ))}
        </div>
      )}
      {sources.exercises.length > 0 && (
        <>
          <h3 className="mt-5 text-[13px] font-semibold text-muted">{t('Exercises, TD & exam')}</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {sources.exercises.map((source) => (
              <SourceCard key={`${source.doc}-${source.page}-${source.label}`} source={source} />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
