import { ExternalLink, FileText } from 'lucide-react'
import { Link } from 'react-router'

import { SOURCE_DOCS, SOURCE_DOC_ORDER, sourceDocCover } from '../../shared/sources'

// List of every bundled course / TD / exam PDF with its page count and cover.
export function SourcesPage() {
  return (
    <div>
      <h1 className="text-[26px] font-bold tracking-[-0.02em]">Course PDFs & TD</h1>
      <p className="mt-1 max-w-2xl text-[14px] text-muted">
        The original course and exercise sheets used to build the decks. Open any file in your browser’s PDF viewer, or use the page references on each deck to jump straight to a page.
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {SOURCE_DOC_ORDER.map((id) => {
          const doc = SOURCE_DOCS[id]
          return (
            <a
              key={id}
              href={doc.file}
              target="_blank"
              rel="noreferrer"
              className="group flex gap-4 rounded-card bg-surface p-4 shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-pop"
            >
              <span className="relative block h-[144px] w-[104px] shrink-0 overflow-hidden rounded-[12px] border border-line bg-surface-2">
                <img
                  src={sourceDocCover(id)}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </span>
              <span className="flex min-w-0 flex-1 flex-col justify-between">
                <span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-accent">
                    <FileText className="size-3" />
                    {doc.kind === 'course' ? 'Cours' : doc.kind === 'td' ? 'TD' : 'Examen'}
                  </span>
                  <span className="mt-2 block text-[15px] font-semibold leading-snug">{doc.title}</span>
                  <span className="mt-1 block text-[12.5px] text-muted">{doc.pages} {doc.pages === 1 ? 'page' : 'pages'} · PDF</span>
                </span>
                <span className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-accent">
                  Open PDF
                  <ExternalLink className="size-3.5" />
                </span>
              </span>
            </a>
          )
        })}
      </div>
      <p className="mt-6 text-[12.5px] text-faint">
        Deck pages show page thumbnails for the relevant chapters. <Link to="/" className="text-accent underline-offset-2 hover:underline">Back to library</Link>
      </p>
    </div>
  )
}
