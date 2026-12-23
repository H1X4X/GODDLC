import { ArrowLeft, Printer } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router'

import { LoadError } from '../components/LoadError'
import { MathText } from '../components/MathText'
import { Button, Spinner } from '../components/ui'
import { useDeck } from '../lib/api'
import type { Card } from '../../shared/types'
import { parseVideoCard } from '../../shared/video'

// Print-friendly cheat sheet: every card of the deck on a clean page with
// @media print styles hiding the controls.
export function CheatSheet() {
  const { id } = useParams()
  const { data, isLoading, isError, error, refetch } = useDeck(id)

  useEffect(() => {
    if (data) document.title = `${data.deck.title} — Cheat sheet`
    return () => {
      document.title = 'GODDLC'
    }
  }, [data])

  if (isError) return <LoadError error={error} onRetry={() => void refetch()} title="Could not load this deck" />
  if (isLoading || !data) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }
  const cards = data.cards
  const regular = cards.filter((card) => !parseVideoCard(card))
  const videos = cards.filter((card) => parseVideoCard(card))

  return (
    <div className="print-sheet mx-auto max-w-[900px] px-6 py-8 print:max-w-none print:px-0 print:py-0">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link to={`/decks/${id}`} className="inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-[13.5px] font-medium text-muted hover:bg-surface hover:text-fg">
          <ArrowLeft className="size-4" />
          Back to deck
        </Link>
        <Button variant="primary" onClick={() => window.print()}>
          <Printer />
          Print cheat sheet
        </Button>
      </div>

      <header className="border-b border-line pb-4">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">GODDLC · Cheat sheet</p>
        <h1 className="mt-1 text-[26px] font-bold tracking-[-0.02em]">{data.deck.title}</h1>
        {data.deck.description && <p className="mt-1 text-[14px] text-muted">{data.deck.description}</p>}
      </header>

      <ol className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 print:grid-cols-2">
        {regular.map((card) => (
          <li key={card.id} className="print-card break-inside-avoid rounded-tile border border-line px-3 py-2.5">
            <p className="text-[13px] font-semibold leading-snug">
              <MathText text={card.term} />
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              <MathText text={card.definition} />
            </p>
          </li>
        ))}
      </ol>

      {videos.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[14px] font-semibold">Video explanations</h2>
          <ul className="mt-2 flex flex-col gap-1 text-[12.5px]">
            {videos.map((card) => {
              const video = parseVideoCard(card as Card)
              if (!video) return null
              return (
                <li key={card.id}>
                  <span className="font-medium">{video.title}</span> — <span className="text-muted">{video.description}</span>{' '}
                  <span className="text-muted">{video.url}</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
