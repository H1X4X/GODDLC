import { AnimatePresence, motion } from 'motion/react'
import { CalendarCheck, Check, RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { MathText } from '../components/MathText'
import { StudyFrame } from '../components/Shell'
import { Button, Spinner } from '../components/ui'
import { recordSession, useInvalidate, useReview } from '../lib/api'
import { cx } from '../lib/cx'
import type { ReviewCard, SessionResult } from '../../shared/types'

// Daily review: every card due today from all decks, in one session, grouped
// by deck. Answers are saved per deck when that deck's due cards are done
// (and when leaving early), so partial progress is kept.
export function Review() {
  const navigate = useNavigate()
  const invalidate = useInvalidate()
  const { data, isLoading, isError, refetch } = useReview()
  const [session, setSession] = useState<ReviewCard[] | null>(null)
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [results, setResults] = useState<SessionResult[]>([])
  const [direction, setDirection] = useState<1 | -1>(1)
  const pending = useRef<Map<string, SessionResult[]>>(new Map())
  const saves = useRef<Promise<unknown>[]>([])
  const lastFlush = useRef(Date.now())
  const locked = useRef(false)

  useEffect(() => {
    if (data && session === null) setSession(data.cards)
  }, [data, session])

  const card = session?.[index]
  const total = session?.length ?? 0
  const done = session !== null && total > 0 && index >= total
  const known = results.filter((r) => r.correct).length

  function save(deckId: string, list: SessionResult[], duration: number) {
    saves.current.push(recordSession(deckId, 'review', list, duration).catch(() => {}))
  }

  function flush() {
    const entries = [...pending.current.entries()]
    if (entries.length === 0) return
    const duration = Math.round((Date.now() - lastFlush.current) / entries.length)
    lastFlush.current = Date.now()
    pending.current = new Map()
    for (const [deckId, list] of entries) save(deckId, list, duration)
  }

  async function flushAndWait() {
    flush()
    await Promise.all(saves.current)
    saves.current = []
  }

  function flushDeck(deckId: string) {
    const list = pending.current.get(deckId)
    if (!list || list.length === 0) return
    pending.current.delete(deckId)
    const duration = Date.now() - lastFlush.current
    lastFlush.current = Date.now()
    save(deckId, list, duration)
  }

  function answer(correct: boolean) {
    if (!card || done || !flipped || locked.current) return
    locked.current = true
    setDirection(correct ? 1 : -1)
    setResults((r) => [...r, { cardId: card.id, correct }])
    const list = pending.current.get(card.deckId) ?? []
    list.push({ cardId: card.id, correct })
    pending.current.set(card.deckId, list)
    // When the deck's last due card is answered, save this deck's results.
    const moreInDeck = (session ?? []).slice(index + 1).some((c) => c.deckId === card.deckId)
    if (!moreInDeck) flushDeck(card.deckId)
    setFlipped(false)
    window.setTimeout(() => {
      locked.current = false
      setIndex((i) => i + 1)
    }, 40)
  }

  async function exit() {
    await flushAndWait()
    void invalidate('decks', 'deck', 'stats', 'me', 'review')
    navigate('/')
  }

  async function reviewWhatIsLeft() {
    // Wait for the saved answers so the server already moved the due dates.
    await flushAndWait()
    const fresh = await refetch()
    locked.current = false
    setIndex(0)
    setFlipped(false)
    setResults([])
    pending.current = new Map()
    lastFlush.current = Date.now()
    setSession(fresh.data?.cards ?? [])
  }

  // Save pending answers if the tab or page closes mid-session.
  useEffect(
    () => () => {
      flush()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  useEffect(() => {
    if (!done) return
    flush()
    void invalidate('decks', 'deck', 'stats', 'me', 'review')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done || !card) return
      if (e.key === ' ' || e.key === 'Enter') (e.preventDefault(), setFlipped((f) => !f))
      if (e.key === 'ArrowRight') answer(true)
      if (e.key === 'ArrowLeft') answer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (isError && session === null) {
    return (
      <StudyFrame title="Daily review" onExit={() => void exit()}>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-[17px] font-semibold">Could not load today's review</p>
          <Button className="mt-4" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      </StudyFrame>
    )
  }
  if ((isLoading && session === null) || session === null) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }
  if (session.length === 0) {
    return (
      <StudyFrame title="Daily review" onExit={() => void exit()}>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <span className="grid size-16 place-items-center rounded-card bg-success-soft text-success">
            <CalendarCheck className="size-7" />
          </span>
          <p className="mt-5 text-[22px] font-bold tracking-tight">All caught up</p>
          <p className="mt-1 max-w-sm text-[14.5px] text-muted">No cards are due today. New cards and cards you are still learning show up here.</p>
          <Button className="mt-6" onClick={() => void exit()}>
            Back to library
          </Button>
        </div>
      </StudyFrame>
    )
  }

  return (
    <StudyFrame title="Daily review" progress={total ? Math.min(1, index / total) : 0} onExit={() => void exit()} right={!done && <span className="text-[13px] tabular-nums text-muted">{Math.min(index + 1, total)} of {total}</span>}>
      {done ? (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center text-center">
          <span className="grid size-16 place-items-center rounded-card bg-success-soft text-success">
            <CalendarCheck className="size-7" />
          </span>
          <h1 className="mt-5 text-[28px] font-bold tracking-[-0.02em]">Daily review done</h1>
          <p className="mt-2 text-[15px] text-muted">
            {known} of {results.length} correct. Cards you missed stay due for today.
          </p>
          <div className="mt-6 grid w-full grid-cols-2 gap-2">
            <Button onClick={() => void exit()}>Back to library</Button>
            <Button variant="primary" onClick={() => void reviewWhatIsLeft()}>
              Review what's left
            </Button>
          </div>
        </motion.div>
      ) : (
        <div className="flex flex-1 flex-col">
          <div className="flex items-center justify-between gap-3 text-[13px] font-medium">
            {card && (
              <span className="inline-flex h-7 min-w-0 items-center gap-2 rounded-[9px] bg-surface-2 px-2.5 text-muted">
                <span className="size-2 shrink-0 rounded-full" style={{ background: `hsl(${card.deckHue} 70% 55%)` }} />
                <span className="truncate">{card.deckTitle}</span>
              </span>
            )}
            <span className="inline-flex h-7 shrink-0 items-center rounded-[9px] bg-success-soft px-2.5 tabular-nums text-success">{known} known</span>
          </div>

          <div className="relative mt-5 flex-1 [perspective:1600px]" style={{ minHeight: 360 }}>
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              {card && (
                <motion.button
                  key={card.id}
                  type="button"
                  custom={direction}
                  onClick={() => setFlipped((f) => !f)}
                  variants={{ exit: (d: number) => ({ opacity: 0, x: d * 160, rotate: d * 4, transition: { duration: 0.3 } }) }}
                  initial={{ opacity: 0, x: 0, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit="exit"
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="preserve-3d absolute inset-0 w-full cursor-pointer text-left"
                  aria-label="Flip card"
                >
                  <motion.div animate={{ rotateY: flipped ? 180 : 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} className="preserve-3d relative size-full">
                    <Face label="Term" className="bg-surface">
                      {card.hasImage && <img src={`/api/decks/${card.deckId}/cards/${card.id}/image`} alt="" className="mb-6 max-h-[180px] rounded-[16px] object-cover" />}
                      <p className="text-balance text-center text-[32px] font-bold tracking-tight sm:text-[40px]">
                        <MathText text={card.term} />
                      </p>
                    </Face>
                    <Face label="Definition" className="bg-fg text-white [transform:rotateY(180deg)]">
                      <p className="text-balance text-center text-[22px] font-medium leading-snug sm:text-[28px]">
                        <MathText text={card.definition} />
                      </p>
                    </Face>
                  </motion.div>
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <button type="button" onClick={() => answer(false)} disabled={!flipped} className="inline-flex h-14 items-center justify-center gap-2 rounded-[16px] border-2 border-danger/30 bg-danger-soft text-[15px] font-semibold text-danger transition-colors hover:border-danger disabled:pointer-events-none disabled:opacity-40">
              <X className="size-5" />
              Still learning
            </button>
            <button type="button" onClick={() => setFlipped((f) => !f)} aria-label="Flip" className="grid size-14 place-items-center rounded-[16px] border border-line-strong bg-surface text-muted transition-colors hover:text-fg">
              <RotateCcw className="size-5" />
            </button>
            <button type="button" onClick={() => answer(true)} disabled={!flipped} className="inline-flex h-14 items-center justify-center gap-2 rounded-[16px] border-2 border-success/30 bg-success-soft text-[15px] font-semibold text-success transition-colors hover:border-success disabled:pointer-events-none disabled:opacity-40">
              <Check className="size-5" />
              Got it
            </button>
          </div>
          <p className="mt-3 text-center text-[12.5px] text-faint">Space flips, then arrow keys answer</p>
        </div>
      )}
    </StudyFrame>
  )
}

function Face({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cx('backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-[28px] p-8 shadow-float sm:p-12', className)}>
      <span className="absolute left-6 top-5 text-[12.5px] font-medium opacity-50">{label}</span>
      {children}
    </div>
  )
}
