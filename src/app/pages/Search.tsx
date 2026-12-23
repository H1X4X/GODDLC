import { Search as SearchIcon, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { MathText } from '../components/MathText'
import { EmptyState, inputClass, Spinner } from '../components/ui'
import { useSearch } from '../lib/api'
import { deckIcon } from '../lib/deckStyle'
import { useI18n } from '../lib/i18n'

// Global search across every deck and card, including video cards.
export function SearchPage() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  const inputRef = useRef<HTMLInputElement>(null)
  const trimmed = query.trim()
  const { data, isFetching, isError, error } = useSearch(trimmed)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if ((params.get('q') ?? '') !== trimmed) setParams(trimmed ? { q: trimmed } : {}, { replace: true })
    }, 200)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmed])

  return (
    <div>
      <h1 className="text-[26px] font-bold tracking-[-0.02em]">{t('Search')}</h1>
      <p className="mt-1 text-[14px] text-muted">Find any deck, card or video explanation.</p>

      <div className="relative mt-5">
        <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Search decks, cards, videos…')}
          aria-label={t('Search everything')}
          className={`${inputClass} h-11 pl-10 pr-10 text-[14.5px]`}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('')
              inputRef.current?.focus()
            }}
            className="absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-faint hover:bg-surface-2 hover:text-fg"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {!trimmed && (
        <div className="mt-8 rounded-card border-2 border-dashed border-line-strong px-6 py-12 text-center text-[14px] text-muted">
          Start typing to search across all decks, cards and videos.
        </div>
      )}
      {trimmed && isFetching && !data && (
        <div className="mt-8 grid place-items-center py-12">
          <Spinner />
        </div>
      )}
      {trimmed && isError && <p className="mt-6 text-[13.5px] text-danger">{error instanceof Error ? error.message : 'Search failed.'}</p>}
      {trimmed && data && data.decks.length === 0 && data.cards.length === 0 && (
        <EmptyState icon={<SearchIcon />} title={t('No results')} description={`Nothing matches “${trimmed}”.`} />
      )}
      {trimmed && data && data.decks.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[14px] font-semibold text-muted">{t('Decks')} ({data.decks.length})</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {data.decks.map((deck) => {
              const Icon = deckIcon(deck.title)
              return (
                <Link
                  key={deck.id}
                  to={`/decks/${deck.id}`}
                  className="flex items-center gap-3 rounded-card bg-surface px-4 py-3 shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-pop"
                >
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-[13px] text-white"
                    style={{ background: `linear-gradient(135deg, hsl(${deck.hue} 70% 60%), hsl(${deck.hue + 30} 70% 48%))` }}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold">{deck.title}</span>
                    <span className="block truncate text-[12.5px] text-muted">{deck.cardCount} cards{deck.description ? ` · ${deck.description}` : ''}</span>
                  </span>
                </Link>
              )
            })}
          </div>
        </section>
      )}
      {trimmed && data && data.cards.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[14px] font-semibold text-muted">{t('Cards')} ({data.cards.length})</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {data.cards.map((card) => (
              <li key={card.id}>
                <Link
                  to={`/decks/${card.deckId}?card=${card.id}`}
                  className="block rounded-card bg-surface px-4 py-3 shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-pop"
                >
                  <span className="flex items-center gap-2 text-[12px] font-medium text-faint">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: `hsl(${card.deckHue} 70% 55%)` }} />
                    {card.deckTitle}
                  </span>
                  <span className="mt-1 block text-[14.5px] font-semibold leading-snug">
                    <MathText text={card.term} />
                  </span>
                  <span className="mt-1 line-clamp-2 block text-[13px] leading-relaxed text-muted">
                    <MathText text={card.definition} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
