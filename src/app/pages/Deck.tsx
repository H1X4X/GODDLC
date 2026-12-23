import { ArrowLeft, Bot, Brain, Check, Clock, Download, Image as ImageIcon, Layers, ListChecks, MoreHorizontal, Pencil, PenLine, Plus, Printer, Search, Shuffle, Sparkles, Trash2, Wrench, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'

import { AssistantPanel } from '../components/AssistantPanel'
import { LoadError } from '../components/LoadError'
import { MathText } from '../components/MathText'
import { ProgressRing } from '../components/DeckCard'
import { SourceReferences } from '../components/SourceReferences'
import { VideoPreviewCard } from '../components/VideoCard'
import { Button, ConfirmDialog, Dialog, Field, Input, Menu, Spinner, Textarea, useFieldId, useToast } from '../components/ui'
import { api, uploadCardImage, useApiMutation, useDeck, useInvalidate, useMe, useMistakes } from '../lib/api'
import { askAi, parseAiJson } from '../lib/assistantClient'
import { cx } from '../lib/cx'
import { DECK_COLORS, deckIcon } from '../lib/deckStyle'
import { deckToExport, downloadText, safeFilename } from '../lib/exportImport'
import { relativeTime } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { MAX_BULK_CARDS, parseCards } from '../../shared/parseCards'
import { parseQcm } from '../../shared/qcm'
import type { Card } from '../../shared/types'
import { parseVideoCard, type VideoInfo } from '../../shared/video'

function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

const baseModes = [
  { key: 'flashcards', label: 'Flashcards', detail: 'Flip through and sort what you know', icon: Layers, min: 1 },
  { key: 'learn', label: 'Learn', detail: 'Multiple choice, focused on weak cards', icon: Brain, min: 4 },
  { key: 'match', label: 'Match', detail: 'Pair terms and definitions against the clock', icon: Shuffle, min: 3 },
  { key: 'write', label: 'Write the answer', detail: 'Type the answer, then check it', icon: PenLine, min: 1 },
]

export function Deck() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { t } = useI18n()
  const { data, isLoading, isError, error, refetch } = useDeck(id)
  const { data: me } = useMe()
  const { data: mistakesData } = useMistakes(id)
  const [params] = useSearchParams()
  const focusCard = params.get('card')
  const scrolledTo = useRef<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [editingCard, setEditingCard] = useState<Card | null>(null)
  const [deletingCard, setDeletingCard] = useState<Card | null>(null)
  const [asking, setAsking] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [query, setQuery] = useState('')
  const invalidate = useInvalidate()

  const remove = useApiMutation(
    (_snapshot: { title: string; description: string | null; hue: number; cards: { term: string; definition: string }[] }) => api(`/decks/${id}`, { method: 'DELETE' }),
    ['decks', 'stats', 'me'],
    {
      onSuccess: (_result, snapshot) => {
        navigate('/')
        toast('Deck deleted', {
          action: {
            label: 'Undo',
            onClick: async () => {
              await api('/decks', { method: 'POST', json: snapshot })
              await invalidate('decks', 'stats', 'me')
            },
          },
        })
      },
    },
  )
  const removeCard = useApiMutation(
    (card: Card) => api(`/decks/${id}/cards/${card.id}`, { method: 'DELETE' }),
    ['deck', 'decks', 'stats', 'me', 'mistakes'],
    {
      onSuccess: (_result, card) => {
        setDeletingCard(null)
        toast('Card deleted', {
          action: {
            label: 'Undo',
            onClick: async () => {
              await api(`/decks/${id}/cards`, { method: 'POST', json: { cards: [{ term: card.term, definition: card.definition }] } })
              await invalidate('deck', 'decks', 'stats', 'me', 'mistakes')
            },
          },
        })
      },
    },
  )
  const imageMutation = useApiMutation((input: { cardId: string; file: File }) => uploadCardImage(id!, input.cardId, input.file), ['deck'], { onSuccess: () => toast('Image added') })
  const removeImage = useApiMutation((cardId: string) => api(`/decks/${id}/cards/${cardId}/image`, { method: 'DELETE' }), ['deck'])
  const fileInput = useRef<HTMLInputElement>(null)
  const [imageTarget, setImageTarget] = useState<string | null>(null)

  // Links from "Fix my mistakes" open the deck at one card.
  useEffect(() => {
    if (!focusCard || !data || scrolledTo.current === focusCard) return
    scrolledTo.current = focusCard
    window.requestAnimationFrame(() => document.getElementById(`card-${focusCard}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
  }, [focusCard, data])

  if (isError) return <LoadError error={error} onRetry={() => void refetch()} title="Could not load this deck" fullScreen={false} />
  if (isLoading || !data) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner />
      </div>
    )
  }
  const { deck, cards, sessions } = data
  const videoEntries: { card: Card; video: VideoInfo }[] = []
  const regularCards: Card[] = []
  for (const card of cards) {
    const video = parseVideoCard(card)
    if (video) videoEntries.push({ card, video })
    else regularCards.push(card)
  }
  const weak = regularCards.filter((c) => c.progress.mastery < 40).length
  const qcmCount = regularCards.filter((c) => parseQcm(c.term, c.definition) !== null).length
  const mistakeCount = mistakesData?.items.length ?? 0
  const DeckIcon = deckIcon(deck.title)
  const tiles = [
    ...baseModes.map((m) => ({ key: m.key, label: m.label, detail: m.detail, icon: m.icon, disabled: regularCards.length < m.min, hint: `Needs at least ${m.min} ${m.min === 1 ? 'card' : 'cards'}` })),
    ...(qcmCount > 0 ? [{ key: 'qcm', label: 'QCM', detail: `${qcmCount} questions, answers A to D`, icon: ListChecks, disabled: false, hint: '' }] : []),
    ...(qcmCount >= 4 ? [{ key: 'exam', label: 'Exam', detail: 'Timed exam, corrections at the end', icon: Clock, disabled: false, hint: '' }] : []),
    ...(mistakeCount > 0 ? [{ key: 'fix', label: 'Fix my mistakes', detail: `${mistakeCount} to review with the card that explains`, icon: Wrench, disabled: false, hint: '' }] : []),
  ]
  const needle = normalize(query.trim())
  const shown = needle ? regularCards.filter((c) => normalize(c.term).includes(needle) || normalize(c.definition).includes(needle)) : regularCards
  const videosShown = needle
    ? videoEntries.filter(({ card, video }) => normalize(`${video.title} ${video.description} ${card.term} ${card.definition}`).includes(needle))
    : videoEntries
  function exportDeck() {
    downloadText(`${safeFilename(deck.title)}.json`, JSON.stringify(deckToExport(deck, cards), null, 2))
    toast('Deck exported')
  }

  return (
    <div>
      <Link to="/" className="inline-flex h-8 items-center gap-1.5 text-[13.5px] text-muted hover:text-fg">
        <ArrowLeft className="size-4" />
        Library
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="relative grid place-items-center">
            <ProgressRing value={deck.mastery} size={64} stroke={5} hue={deck.hue} />
            <span className="absolute text-[13px] font-bold tabular-nums">{deck.mastery}%</span>
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-[11px] text-white" style={{ background: `linear-gradient(135deg, hsl(${deck.hue} 70% 60%), hsl(${deck.hue + 30} 70% 48%))` }}>
                <DeckIcon className="size-4" />
              </span>
              <h1 className="text-[28px] font-bold tracking-[-0.02em]">{deck.title}</h1>
            </div>
            {deck.description && <p className="mt-1 max-w-xl text-[14.5px] text-muted">{deck.description}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-faint">
              <span>{regularCards.length} cards</span>
              {videoEntries.length > 0 && <span>{videoEntries.length} videos</span>}
              <span>{deck.mastered} mastered</span>
              {weak > 0 && <span className="text-warning">{weak} still learning</span>}
              {deck.lastStudiedAt && <span>Studied {relativeTime(deck.lastStudiedAt)}</span>}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setAsking(true)}>
            <Bot />
            {t('Ask AI')}
          </Button>
          <Button onClick={() => setAdding(true)}>
            <Plus />
            {t('Add cards')}
          </Button>
          <Menu
            trigger={
              <Button size="icon" aria-label="More">
                <MoreHorizontal />
              </Button>
            }
            items={[
              { label: t('Edit deck'), icon: <Pencil />, onSelect: () => setEditing(true) },
              { label: t('Generate cards with AI'), icon: <Sparkles />, onSelect: () => setGenerating(true) },
              { label: t('Export deck (JSON)'), icon: <Download />, onSelect: exportDeck },
              { label: t('Print cheat sheet'), icon: <Printer />, onSelect: () => navigate(`/decks/${deck.id}/cheatsheet`) },
              { label: t('Delete deck'), icon: <Trash2 />, danger: true, onSelect: () => setDeleting(true) },
            ]}
          />
        </div>
      </header>

      <SourceReferences title={deck.title} />

      {videosShown.length > 0 && (
        <section className="mt-8" aria-labelledby="deck-videos">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="deck-videos" className="text-[14px] font-semibold text-muted">
              {t('Videos')}{needle ? ` (${videosShown.length} of ${videoEntries.length})` : ''}
            </h2>
            <span className="text-[12.5px] text-faint">Previews open on YouTube</span>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videosShown.map(({ card, video }) => (
              <VideoPreviewCard key={card.id} cardId={card.id} video={video} />
            ))}
          </div>
        </section>
      )}

      <div className={cx('mt-8 grid gap-3', tiles.length <= 3 ? 'sm:grid-cols-3' : tiles.length === 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2 lg:grid-cols-3')}>
        {tiles.map(({ key, label, detail, icon: Icon, disabled, hint }) => (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => navigate(`/decks/${deck.id}/${key}`)}
            className="group flex h-[108px] flex-col justify-between rounded-card bg-surface p-4 text-left shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-pop disabled:pointer-events-none disabled:opacity-50"
          >
            <span className="grid size-9 place-items-center rounded-[12px] bg-accent-soft text-accent">
              <Icon className="size-4" />
            </span>
            <span>
              <span className="block text-[15px] font-semibold">{t(label)}</span>
              <span className="block text-[12.5px] text-muted">{disabled ? hint : detail}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-muted">
          {t('Cards')}{needle ? ` (${shown.length} of ${regularCards.length})` : ''}
        </h2>
        <div className="flex items-center gap-3">
          {cards.length > 0 && (
            <label className="relative block w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Search cards')} aria-label={t('Search cards')} className="pl-9" />
            </label>
          )}
          {sessions[0] && (
            <span className="text-[13px] text-faint">
              Last session {sessions[0].accuracy}% in {sessions[0].mode}
            </span>
          )}
        </div>
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {shown.map((card) => (
          <li
            key={card.id}
            id={`card-${card.id}`}
            className={cx('group grid grid-cols-[1fr_1fr_auto] items-center gap-4 rounded-card bg-surface px-5 py-3.5 shadow-card', focusCard === card.id && 'ring-2 ring-accent ring-offset-2 ring-offset-bg')}
          >
            <div className="flex items-start gap-4">
              <span className="w-6 shrink-0 pt-0.5 text-[12px] tabular-nums text-faint">{regularCards.indexOf(card) + 1}</span>
              <div className="min-w-0">
                <p className="text-[15px] font-medium leading-snug">
                  <MathText text={card.term} />
                </p>
                {card.hasImage && <img src={`/api/decks/${deck.id}/cards/${card.id}/image`} alt="" className="mt-2 h-20 w-28 rounded-[12px] object-cover" />}
              </div>
            </div>
            <p className="border-l border-line pl-4 text-[14.5px] leading-snug text-muted">
              <MathText text={card.definition} />
            </p>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-0.5">
                {me?.capabilities.files && (
                  <button
                    type="button"
                    aria-label={card.hasImage ? 'Remove image' : 'Add image'}
                    onClick={() => {
                      if (card.hasImage) removeImage.mutate(card.id)
                      else {
                        setImageTarget(card.id)
                        fileInput.current?.click()
                      }
                    }}
                    className={cx('grid size-8 place-items-center rounded-tile text-faint hover:bg-surface-2 hover:text-fg', card.hasImage && 'text-accent')}
                  >
                    <ImageIcon className="size-4" />
                  </button>
                )}
                <button type="button" aria-label="Edit card" onClick={() => setEditingCard(card)} className="grid size-8 place-items-center rounded-tile text-faint hover:bg-surface-2 hover:text-fg">
                  <Pencil className="size-4" />
                </button>
                <button type="button" aria-label="Delete card" onClick={() => setDeletingCard(card)} className="grid size-8 place-items-center rounded-tile text-faint hover:bg-surface-2 hover:text-danger">
                  <Trash2 className="size-4" />
                </button>
              </div>
              <span className="w-[88px] text-right"><MasteryPill value={card.progress.mastery} /></span>
            </div>
          </li>
        ))}
        {regularCards.length === 0 && (
          <li className="rounded-card border-2 border-dashed border-line-strong py-12 text-center">
            <p className="text-[15px] font-medium">No cards yet</p>
            <Button variant="primary" className="mt-4" onClick={() => setAdding(true)}>
              <Plus />
              Add cards
            </Button>
          </li>
        )}
        {regularCards.length > 0 && shown.length === 0 && (
          <li className="rounded-card border-2 border-dashed border-line-strong py-10 text-center text-[14px] text-muted">
            {needle && videosShown.length > 0 ? 'No other cards match your search.' : 'No cards match your search.'}
          </li>
        )}
      </ul>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file && imageTarget) imageMutation.mutate({ cardId: imageTarget, file })
          e.target.value = ''
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingCard)}
        onClose={() => setDeletingCard(null)}
        onConfirm={() => deletingCard && removeCard.mutate(deletingCard)}
        loading={removeCard.isPending}
        title="Delete this card?"
        description="The card is removed. You can undo right after from the toast."
      />
      <AssistantPanel open={asking} onClose={() => setAsking(false)} deckId={deck.id} deckTitle={deck.title} deckDescription={deck.description} cards={regularCards} />
      <AddCardsDialog open={adding} onClose={() => setAdding(false)} deckId={deck.id} />
      <GenerateCardsDialog open={generating} onClose={() => setGenerating(false)} deckId={deck.id} deckTitle={deck.title} />
      <EditDeckDialog open={editing} onClose={() => setEditing(false)} deckId={deck.id} title={deck.title} description={deck.description ?? ''} hue={deck.hue} />
      <EditCardDialog key={editingCard?.id ?? 'closed'} card={editingCard} deckId={deck.id} onClose={() => setEditingCard(null)} />
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        onConfirm={() =>
          remove.mutate({
            title: deck.title,
            description: deck.description,
            hue: deck.hue,
            cards: cards.map((card) => ({ term: card.term, definition: card.definition })),
          })
        }
        loading={remove.isPending}
        title={`Delete ${deck.title}?`}
        description="All its cards, progress and session history are removed. You can undo right after from the toast."
      />
    </div>
  )
}

export function MasteryPill({ value }: { value: number }) {
  const tone = value >= 80 ? 'bg-success-soft text-success' : value >= 40 ? 'bg-warning-soft text-warning' : value > 0 ? 'bg-danger-soft text-danger' : 'bg-surface-2 text-faint'
  const label = value >= 80 ? 'Mastered' : value >= 40 ? 'Learning' : value > 0 ? 'Weak' : 'New'
  return <span className={cx('inline-flex h-6 items-center gap-1 rounded-[8px] px-2 text-[12px] font-medium', tone)}>{value >= 80 && <Check className="size-3" />}{label}</span>
}

function FieldInput(props: React.ComponentPropsWithoutRef<typeof Input>) {
  const id = useFieldId()
  return <Input id={id} {...props} />
}
function FieldTextarea(props: React.ComponentPropsWithoutRef<typeof Textarea>) {
  const id = useFieldId()
  return <Textarea id={id} {...props} />
}

function AddCardsDialog({ open, onClose, deckId }: { open: boolean; onClose: () => void; deckId: string }) {
  const toast = useToast()
  const [rows, setRows] = useState([{ term: '', definition: '' }])
  const [bulk, setBulk] = useState('')
  const [tab, setTab] = useState<'one' | 'bulk'>('one')
  const allParsed = tab === 'one' ? rows.filter((r) => r.term.trim() && r.definition.trim()) : parseCards(bulk)
  const cards = allParsed.slice(0, MAX_BULK_CARDS)
  const skipped = allParsed.length - cards.length
  const add = useApiMutation(() => api<{ added: number }>(`/decks/${deckId}/cards`, { method: 'POST', json: { cards } }), ['deck', 'decks', 'stats', 'me'], {
    onSuccess: (r) => {
      toast(`${r.added} ${r.added === 1 ? 'card' : 'cards'} added`)
      setRows([{ term: '', definition: '' }])
      setBulk('')
      onClose()
    },
  })
  function submit(e: FormEvent) {
    e.preventDefault()
    if (cards.length) add.mutate(undefined)
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add cards"
      width={560}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="add-cards" loading={add.isPending} disabled={cards.length === 0}>
            Add {cards.length > 0 ? cards.length : ''} {cards.length === 1 ? 'card' : 'cards'}
          </Button>
        </>
      }
    >
      <div className="grid h-9 grid-cols-2 rounded-control bg-surface-2 p-1 text-[13px] font-medium">
        {(['one', 'bulk'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={cx('rounded-[10px] transition-colors', tab === t ? 'bg-surface shadow-card' : 'text-muted')}>
            {t === 'one' ? 'One by one' : 'Paste a list'}
          </button>
        ))}
      </div>
      <form id="add-cards" onSubmit={submit} className="mt-4">
        {tab === 'one' ? (
          <div className="flex flex-col gap-2">
            {rows.map((row, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_36px] gap-2">
                <Input placeholder="Term" value={row.term} onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, term: e.target.value } : r)))} />
                <Input placeholder="Definition" value={row.definition} onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, definition: e.target.value } : r)))} />
                <Button size="icon" variant="ghost" aria-label="Remove row" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                  <X />
                </Button>
              </div>
            ))}
            <Button variant="ghost" className="self-start" onClick={() => setRows([...rows, { term: '', definition: '' }])}>
              <Plus />
              Another card
            </Button>
          </div>
        ) : (
          <Field label="Cards" hint="One per line: term, then a dash, colon or tab, then the definition.">
            <FieldTextarea value={bulk} onChange={(e) => setBulk(e.target.value)} className="min-h-[180px] font-mono text-[13px]" placeholder={'photosynthesis - how plants make food from light\nosmosis - water moving across a membrane'} />
          </Field>
        )}
        {skipped > 0 && (
          <p className="mt-3 text-[12.5px] text-warning">
            Only the first {MAX_BULK_CARDS} cards can be added at once; {skipped} more {skipped === 1 ? 'line will' : 'lines will'} be skipped.
          </p>
        )}
        {add.error && <p className="mt-3 text-[13px] text-danger">{add.error.message}</p>}
      </form>
    </Dialog>
  )
}

function EditDeckDialog({ open, onClose, deckId, title, description, hue }: { open: boolean; onClose: () => void; deckId: string; title: string; description: string; hue: number }) {
  const [form, setForm] = useState({ title, description, hue })
  useEffect(() => {
    if (open) setForm({ title, description, hue })
  }, [open, title, description, hue])
  const save = useApiMutation(() => api(`/decks/${deckId}`, { method: 'PATCH', json: form }), ['deck', 'decks'], { onSuccess: onClose })
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit deck"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={!form.title.trim()}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Title">
          <FieldInput value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Description">
          <FieldInput value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <Field label="Cover colour">
          <div className="flex flex-wrap gap-2">
            {[...new Set([...DECK_COLORS, form.hue])].map((value) => (
              <button
                key={value}
                type="button"
                aria-label={`Cover colour ${value}`}
                aria-pressed={form.hue === value}
                onClick={() => setForm({ ...form, hue: value })}
                className={cx(
                  'round size-8 rounded-full transition-transform hover:scale-110',
                  form.hue === value && 'ring-2 ring-fg ring-offset-2 ring-offset-surface',
                )}
                style={{ background: `linear-gradient(135deg, hsl(${value} 70% 60%), hsl(${value + 30} 70% 48%))` }}
              />
            ))}
          </div>
        </Field>
        {save.error && <p className="text-[13px] text-danger">{save.error.message}</p>}
      </div>
    </Dialog>
  )
}

function GenerateCardsDialog({ open, onClose, deckId, deckTitle }: { open: boolean; onClose: () => void; deckId: string; deckTitle: string }) {
  const toast = useToast()
  const [notes, setNotes] = useState('')
  const [count, setCount] = useState(8)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [generated, setGenerated] = useState<{ term: string; definition: string }[]>([])
  const add = useApiMutation((items: { term: string; definition: string }[]) => api<{ added: number }>(`/decks/${deckId}/cards`, { method: 'POST', json: { cards: items } }), ['deck', 'decks', 'stats', 'me'], {
    onSuccess: (r) => {
      toast(`${r.added} ${r.added === 1 ? 'card' : 'cards'} added`)
      setGenerated([])
      setNotes('')
      onClose()
    },
  })
  useEffect(() => {
    if (!open) {
      setError('')
      setGenerated([])
    }
  }, [open])
  async function generate() {
    const text = notes.trim()
    if (!text || busy) return
    setBusy(true)
    setError('')
    try {
      const reply = await askAi([
        {
          role: 'system',
          content: `You create study flashcards for the deck "${deckTitle}". Reply with ONLY a JSON array of exactly ${count} objects like [{"term":"...","definition":"..."}]. Keep terms short, definitions clear and self-contained. Use the language of the notes (French if French). Write math in plain text like u_n, u_{n+1}, a/b, x^2, no LaTeX.`,
        },
        { role: 'user', content: text.slice(0, 12000) },
      ])
      const parsed = parseAiJson<{ term?: unknown; definition?: unknown }[]>(reply)
      const cards = (Array.isArray(parsed) ? parsed : [])
        .map((item) => ({ term: String(item?.term ?? '').trim().slice(0, 600), definition: String(item?.definition ?? '').trim().slice(0, 2000) }))
        .filter((item) => item.term && item.definition)
        .slice(0, 20)
      if (cards.length === 0) throw new Error('The AI reply had no usable cards. Try again.')
      setGenerated(cards)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not generate cards. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Generate cards with AI"
      description="Paste your notes or a lesson summary; AI proposes cards for this deck."
      width={620}
      footer={
        generated.length > 0 ? (
          <>
            <Button onClick={() => setGenerated([])}>Back</Button>
            <Button variant="primary" loading={add.isPending} onClick={() => add.mutate(generated)}>
              Add {generated.length} cards
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" loading={busy} disabled={!notes.trim()} onClick={() => void generate()}>
              <Sparkles />
              Generate
            </Button>
          </>
        )
      }
    >
      {generated.length > 0 ? (
        <ul className="flex max-h-[46vh] flex-col gap-2 overflow-y-auto pr-1">
          {generated.map((item, i) => (
            <li key={i} className="rounded-tile bg-surface-2 px-3 py-2">
              <p className="text-[13.5px] font-semibold">{item.term}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{item.definition}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid gap-3">
          <Field label="Notes or lesson text">
            <FieldTextarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-[170px]"
              placeholder="Paste your course notes, definitions or a summary here…"
            />
          </Field>
          <label className="flex items-center gap-2 text-[13px] text-muted">
            Number of cards
            <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="h-8 rounded-control border border-line-strong bg-surface px-2 text-[13px] text-fg">
              {[5, 8, 10, 15].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          {error && <p className="text-[13px] text-danger">{error}</p>}
          <p className="text-[12px] text-faint">Uses the free keyless AI providers. No key or payment needed.</p>
        </div>
      )}
    </Dialog>
  )
}

function EditCardDialog({ card, deckId, onClose }: { card: Card | null; deckId: string; onClose: () => void }) {
  // Remounted by key whenever a different card opens, so the form starts from
  // that card's current text instead of stale values from a previous open.
  const [form, setForm] = useState(() => ({ term: card?.term ?? '', definition: card?.definition ?? '' }))
  const save = useApiMutation(() => api(`/decks/${deckId}/cards/${card?.id}`, { method: 'PATCH', json: form }), ['deck', 'decks', 'stats'], { onSuccess: onClose })
  return (
    <Dialog
      open={Boolean(card)}
      onClose={onClose}
      title="Edit card"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={!form.term.trim() || !form.definition.trim()}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Term">
          <FieldInput value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })} />
        </Field>
        <Field label="Definition">
          <FieldTextarea value={form.definition} onChange={(e) => setForm({ ...form, definition: e.target.value })} />
        </Field>
        {save.error && <p className="text-[13px] text-danger">{save.error.message}</p>}
      </div>
    </Dialog>
  )
}
