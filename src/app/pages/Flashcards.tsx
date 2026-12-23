import { AnimatePresence, motion } from 'motion/react'
import { RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { LoadError } from '../components/LoadError'
import { MathText } from '../components/MathText'
import { RatingButtons } from '../components/RatingButtons'
import { StudyFrame } from '../components/Shell'
import { StudyNotice } from '../components/StudyNotice'
import { Summary, shuffle } from '../components/Summary'
import { Button, Spinner } from '../components/ui'
import { useDeck } from '../lib/api'
import { cx } from '../lib/cx'
import { useI18n } from '../lib/i18n'
import type { Card, SessionResult, StudyGrade } from '../../shared/types'
import { withoutVideoCards } from '../../shared/video'

export function Flashcards() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { t } = useI18n()
  const { data, isLoading, isError, error, refetch } = useDeck(id)
  const [round, setRound] = useState(0)
  const studyCards = useMemo(() => (data ? withoutVideoCards(data.cards) : []), [data])
  const order = useMemo(() => shuffle(studyCards), [studyCards, round])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [results, setResults] = useState<SessionResult[]>([])
  const [direction, setDirection] = useState<1 | -1>(1)
  const [startedAt, setStartedAt] = useState(Date.now())
  const locked = useRef(false)

  const card: Card | undefined = order[index]
  const done = Boolean(data) && order.length > 0 && index >= order.length

  function rate(grade: StudyGrade) {
    if (!card || !flipped || locked.current) return
    const correct = grade !== 'again'
    locked.current = true
    setDirection(correct ? 1 : -1)
    setResults((r) => [...r, { cardId: card.id, correct, grade }])
    setFlipped(false)
    window.setTimeout(() => {
      locked.current = false
      setIndex((i) => i + 1)
    }, 40)
  }

  function restart() {
    locked.current = false
    setRound((r) => r + 1)
    setIndex(0)
    setResults([])
    setFlipped(false)
    setStartedAt(Date.now())
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done) return
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        setFlipped((f) => !f)
        return
      }
      if (!flipped) return
      const grades: Record<string, StudyGrade> = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy', ArrowLeft: 'again', ArrowRight: 'good' }
      const grade = grades[e.key]
      if (grade) {
        e.preventDefault()
        rate(grade)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (isError) return <LoadError error={error} onRetry={() => void refetch()} title="Could not load this deck" />
  if (isLoading || !data) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }
  if (order.length === 0) {
    return (
      <StudyNotice
        title={data.deck.title}
        onExit={() => navigate(`/decks/${id}`)}
        heading="No cards to study yet"
        description="Add cards to this deck, then come back to flip through them."
        action={<Button onClick={() => navigate(`/decks/${id}`)}>Back to deck</Button>}
      />
    )
  }

  const known = results.filter((r) => r.correct).length

  return (
    <StudyFrame
      title={data.deck.title}
      progress={order.length ? Math.min(1, index / order.length) : 0}
      onExit={() => navigate(`/decks/${id}`)}
      right={!done && <span className="text-[13px] tabular-nums text-muted">{Math.min(index + 1, order.length)} of {order.length}</span>}
    >
      {done ? (
        <Summary deckId={data.deck.id} mode="flashcards" results={results} startedAt={startedAt} onAgain={restart} />
      ) : (
        <div className="flex flex-1 flex-col">
          <div className="flex items-center justify-between text-[13px] font-medium">
            <span className="inline-flex h-7 items-center rounded-[9px] bg-danger-soft px-2.5 tabular-nums text-danger">{results.length - known} still learning</span>
            <span className="inline-flex h-7 items-center rounded-[9px] bg-success-soft px-2.5 tabular-nums text-success">{known} known</span>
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
                      {card.hasImage && <img src={`/api/decks/${data.deck.id}/cards/${card.id}/image`} alt="" className="mb-6 max-h-[180px] rounded-[16px] object-cover" />}
                      <p className="text-balance text-center text-[32px] font-bold tracking-tight sm:text-[40px]">
                        <MathText text={card.term} />
                      </p>
                    </Face>
                    <Face label="Definition" className="bg-fg text-bg [transform:rotateY(180deg)]">
                      <p className="text-balance text-center text-[22px] font-medium leading-snug sm:text-[28px]">
                        <MathText text={card.definition} />
                      </p>
                    </Face>
                  </motion.div>
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-6">
            {!flipped ? (
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-[16px] border-2 border-line-strong bg-surface text-[15px] font-semibold text-fg transition-colors hover:border-accent hover:text-accent"
              >
                <RotateCcw className="size-5" />
                {t('Show answer')}
              </button>
            ) : (
              <RatingButtons onRate={rate} />
            )}
          </div>
          <p className="mt-3 text-center text-[12.5px] text-faint">Space flips · then 1–4 or arrows rate: Again / Hard / Good / Easy</p>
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
