import { ArrowRight, BookOpen, CalendarCheck, Plus, Sparkles, Target, Upload } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { DeckCard } from '../components/DeckCard'
import { Button, Dialog, EmptyState, ErrorState, Field, Input, Skeleton, Textarea, useFieldId, useToast } from '../components/ui'
import { api, useApiMutation, useDecks, useInvalidate, useMe } from '../lib/api'
import { cx } from '../lib/cx'
import { parseDeckText, type ExportDeck } from '../lib/exportImport'
import { useI18n } from '../lib/i18n'
import { getDailyGoal, onDailyGoalChange } from '../lib/prefs'
import { MAX_BULK_CARDS, parseCards } from '../../shared/parseCards'
import type { Deck } from '../../shared/types'

export function Library() {
  const navigate = useNavigate()
  const invalidate = useInvalidate()
  const { t } = useI18n()
  const { data: me } = useMe()
  const { data, isLoading, isError, error, refetch } = useDecks()
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)
  const [goal, setGoal] = useState(getDailyGoal())
  useEffect(() => onDailyGoalChange(() => setGoal(getDailyGoal())), [])
  const decks = data?.items ?? []
  const due = decks.reduce((n, d) => n + d.dueCount, 0)
  const dueDecks = decks.filter((d) => d.dueCount > 0).sort((a, b) => b.dueCount - a.dueCount || a.mastery - b.mastery)
  const next = dueDecks[0] ?? [...decks].filter((d) => d.cardCount > 0).sort((a, b) => a.mastery - b.mastery)[0] ?? decks[0]
  const weakest = [...decks].filter((d) => d.cardCount > 0).sort((a, b) => a.mastery - b.mastery)[0]
  const todayCards = me?.todayCards ?? 0
  const goalProgress = Math.min(100, Math.round((todayCards / goal) * 100))
  const goalReached = todayCards >= goal
  const first = me?.user.name?.split(' ')[0]
  const hour = new Date().getHours()
  const greeting = `${hour < 12 ? t('Good morning') : hour < 18 ? t('Good afternoon') : t('Good evening')}${first ? `, ${first}` : ''}`
  const nextMode = next ? (next.cardCount >= 4 ? 'learn' : next.cardCount >= 1 ? 'flashcards' : null) : null
  const nextMinutes = next ? Math.max(2, Math.ceil((next.dueCount || next.cardCount) / 5)) : 0

  if (isError) {
    return (
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">{greeting}</h1>
        <ErrorState
          title="Could not load your library"
          description={error instanceof Error ? error.message : 'Check your connection and try again.'}
          action={<Button onClick={() => void refetch()}>Try again</Button>}
        />
      </div>
    )
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em]">{greeting}</h1>
          <p className="mt-1 text-[14.5px] text-muted">{due > 0 ? `${due} ${due === 1 ? 'card is' : 'cards are'} due for review` : 'Nothing due. A good day to learn something new.'}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setImporting(true)}>
            <Upload />
            {t('Import')}
          </Button>
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus />
            {t('New deck')}
          </Button>
        </div>
      </div>

      <section className="mt-6 rounded-card bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-[13.5px] font-semibold">
            <Target className="size-4 text-accent" />
            {t('Daily goal')}
          </p>
          <p className="text-[13px] text-muted">{goalReached ? `${todayCards} cards today — goal reached!` : `${todayCards} / ${goal} cards today`}</p>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className={cx('h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]', goalReached ? 'bg-success' : 'bg-accent')} style={{ width: `${goalProgress}%` }} />
        </div>
        {goalReached && (
          <p className="mt-2 flex items-center gap-1.5 text-[12.5px] font-medium text-success">
            <Sparkles className="size-3.5 animate-pulse" />
            Goal complete — great work today. You can change the goal in Settings.
          </p>
        )}
      </section>

      <section className="mt-6 flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card sm:flex-row sm:items-center sm:p-6">
        <span className="grid size-12 shrink-0 place-items-center rounded-[16px] bg-accent-soft text-accent">
          <CalendarCheck className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-muted">{t('Daily review')}</p>
          <p className="mt-0.5 text-[20px] font-bold tracking-tight">{due > 0 ? `${due} ${due === 1 ? 'card' : 'cards'} due today` : 'All caught up'}</p>
          {due > 0 ? (
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
              <span>Across {dueDecks.length} {dueDecks.length === 1 ? 'deck' : 'decks'}:</span>
              {dueDecks.slice(0, 4).map((d) => (
                <span key={d.id} className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ background: `hsl(${d.hue} 70% 55%)` }} />
                  <span className="max-w-[180px] truncate">{d.title}</span>
                  <span className="tabular-nums text-faint">{d.dueCount}</span>
                </span>
              ))}
              {dueDecks.length > 4 && <span className="text-faint">+{dueDecks.length - 4} more</span>}
            </p>
          ) : (
            <p className="mt-1 text-[13px] text-muted">No cards are due today. New cards and cards you are still learning show up here.</p>
          )}
        </div>
        {data && due > 0 && (
          <Button variant="primary" className="shrink-0 self-start sm:self-auto" onClick={() => navigate('/review')}>
            <CalendarCheck />
            Study {due} due {due === 1 ? 'card' : 'cards'}
          </Button>
        )}
      </section>

      {next && (
        <Link
          to={nextMode ? `/decks/${next.id}/${nextMode}` : `/decks/${next.id}`}
          className="group mt-6 flex items-center gap-5 rounded-card bg-fg p-5 text-bg shadow-float transition-transform hover:-translate-y-0.5 sm:p-6"
        >
          <span className="grid size-14 shrink-0 place-items-center rounded-[18px] text-[20px] font-bold" style={{ background: `linear-gradient(135deg, hsl(${next.hue} 70% 60%), hsl(${next.hue + 30} 70% 48%))` }}>
            {next.title[0]?.toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-bg/60">
              {next.cardCount === 0 ? t('Start a deck') : next.dueCount > 0 ? t('Recommended next') : t('Keep it fresh')}
              {weakest && weakest.id === next.id && weakest.mastery < 60 && next.dueCount > 0 ? ' · weakest topic' : ''}
            </span>
            <span className="mt-0.5 block truncate text-[18px] font-semibold">{next.title}</span>
            <span className="mt-0.5 block text-[13px] text-bg/60">
              {next.cardCount === 0
                ? 'Add cards to start studying'
                : next.dueCount > 0
                  ? `${next.dueCount} cards due, about ${nextMinutes} minutes`
                  : `${next.cardCount} cards, about ${nextMinutes} minutes`}
            </span>
          </span>
          <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-bg text-fg transition-transform group-hover:translate-x-0.5">
            <ArrowRight className="size-4" />
          </span>
        </Link>
      )}

      <h2 className="mt-10 text-[14px] font-semibold text-muted">{t('Your decks')}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[168px] rounded-card" />)}
        {decks.map((d, i) => (
          <DeckCard key={d.id} deck={d} index={i} />
        ))}
        {!isLoading && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex h-[168px] flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-line-strong text-muted transition-colors hover:border-accent hover:text-accent"
          >
            <Plus className="size-5" />
            <span className="text-[14px] font-medium">{t('New deck')}</span>
          </button>
        )}
      </div>
      {data && decks.length === 0 && <EmptyState icon={<BookOpen />} title="Your library is empty" description="Create a deck and add a few cards to get started." />}

      <NewDeckDialog open={creating} onClose={() => setCreating(false)} />
      <ImportDialog open={importing} onClose={() => setImporting(false)} onImported={() => void invalidate('decks', 'stats', 'me')} />
    </div>
  )
}

function FieldInput(props: React.ComponentPropsWithoutRef<typeof Input>) {
  const id = useFieldId()
  return <Input id={id} {...props} />
}
function FieldTextarea(props: React.ComponentPropsWithoutRef<typeof Textarea>) {
  const id = useFieldId()
  return <Textarea id={id} {...props} />
}

export function NewDeckDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [cardsText, setCardsText] = useState('')
  const allParsed = parseCards(cardsText)
  const parsed = allParsed.slice(0, MAX_BULK_CARDS)
  const skipped = allParsed.length - parsed.length
  const create = useApiMutation(
    () => api<{ deck: Deck }>('/decks', { method: 'POST', json: { title, description, cards: parsed } }),
    ['decks', 'me', 'stats'],
    {
      onSuccess: (result) => {
        toast('Deck created')
        onClose()
        setTitle('')
        setDescription('')
        setCardsText('')
        navigate(`/decks/${result.deck.id}`)
      },
    },
  )

  function submit(e: FormEvent) {
    e.preventDefault()
    create.mutate(undefined)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New deck"
      width={520}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="new-deck" loading={create.isPending} disabled={!title.trim()}>
            Create{parsed.length > 0 ? ` with ${parsed.length} cards` : ''}
          </Button>
        </>
      }
    >
      <form id="new-deck" onSubmit={submit} className="grid gap-4">
        <Field label="Title">
          <FieldInput required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Spanish essentials" />
        </Field>
        <Field label="Description">
          <FieldInput value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" />
        </Field>
        <Field label="Cards" hint="One per line, term and definition separated by a dash, colon or tab. You can also add them later.">
          <FieldTextarea value={cardsText} onChange={(e) => setCardsText(e.target.value)} placeholder={'hola - hello\ngracias - thank you'} className="min-h-[120px] font-mono text-[13px]" />
        </Field>
        {skipped > 0 && (
          <p className="text-[12.5px] text-warning">
            Only the first {MAX_BULK_CARDS} cards can be added at once; {skipped} more {skipped === 1 ? 'line will' : 'lines will'} be skipped.
          </p>
        )}
        {create.error && <p className="text-[13px] text-danger">{create.error.message}</p>}
      </form>
    </Dialog>
  )
}

function ImportDialog({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: () => void }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [filename, setFilename] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) {
      setFilename('')
      setText('')
      setError('')
    }
  }, [open])

  function parseAll(): ExportDeck[] {
    const trimmed = text.trim()
    if (!trimmed) return []
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const data = JSON.parse(trimmed) as unknown
        const list = Array.isArray(data) ? data : Array.isArray((data as { decks?: unknown }).decks) ? (data as { decks: unknown[] }).decks : [data]
        const decks = list
          .map((raw, i) => {
            const obj = (raw && typeof raw === 'object' ? raw : {}) as { title?: unknown; description?: unknown; hue?: unknown; cards?: unknown }
            const cards = (Array.isArray(obj.cards) ? obj.cards : [])
              .map((item) => {
                const card = (item && typeof item === 'object' ? item : {}) as { term?: unknown; definition?: unknown }
                return { term: String(card.term ?? '').trim().slice(0, 600), definition: String(card.definition ?? '').trim().slice(0, 2000) }
              })
              .filter((card) => card.term && card.definition)
            return {
              title: String(obj.title ?? `Imported deck ${i + 1}`).trim().slice(0, 80),
              description: typeof obj.description === 'string' ? obj.description.slice(0, 300) : null,
              hue: typeof obj.hue === 'number' ? obj.hue : undefined,
              cards,
            }
          })
          .filter((deck) => deck.cards.length > 0)
        if (decks.length > 0) return decks
      } catch {
        /* try CSV/text below */
      }
    }
    const single = parseDeckText(filename || 'imported.csv', trimmed)
    if (single) return [single]
    const parsedCards = parseCards(trimmed)
    if (parsedCards.length > 0) {
      return [{ title: filename.replace(/\.[^.]+$/, '').trim().slice(0, 80) || 'Imported deck', description: null, cards: parsedCards }]
    }
    return []
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const decks = parseAll()
    if (decks.length === 0) {
      setError('No cards found. Send a GODDLC JSON export, a CSV with term,definition columns, or lines like “term - definition”.')
      return
    }
    setBusy(true)
    setError('')
    try {
      let firstId: string | null = null
      for (const deck of decks) {
        const result = await api<{ deck: Deck }>('/decks', { method: 'POST', json: deck })
        if (!firstId) firstId = result.deck.id
      }
      toast(`Imported ${decks.length} ${decks.length === 1 ? 'deck' : 'decks'}`)
      onImported()
      onClose()
      if (firstId) navigate(`/decks/${firstId}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Import decks"
      description="Bring in a GODDLC JSON export, a backup of all decks, or a CSV/text list of cards."
      width={560}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="import-deck" loading={busy} disabled={!text.trim()}>
            Import
          </Button>
        </>
      }
    >
      <form id="import-deck" onSubmit={submit} className="grid gap-4">
        <Field label="File" hint="JSON, CSV or TXT. CSV columns: term, definition.">
          <Input
            type="file"
            accept=".json,.csv,.tsv,.txt,application/json,text/csv,text/plain"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (!file) return
              setFilename(file.name)
              void file.text().then(setText)
            }}
            className="py-1.5"
          />
        </Field>
        <Field label="Or paste it here">
          <FieldTextarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="min-h-[150px] font-mono text-[12.5px]"
            placeholder={'hola - hello\ngracias - thank you'}
          />
        </Field>
        {error && <p className="text-[13px] text-danger">{error}</p>}
      </form>
    </Dialog>
  )
}
