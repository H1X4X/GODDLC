import { AnimatePresence, motion } from 'motion/react'
import { BookOpen, Check, CheckCircle2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { AiExplain } from '../components/AiExplain'
import { LoadError } from '../components/LoadError'
import { MathText } from '../components/MathText'
import { StudyFrame } from '../components/Shell'
import { Summary } from '../components/Summary'
import { Button, Spinner } from '../components/ui'
import { saveMistakes, useDeck, useInvalidate, useMistakes } from '../lib/api'
import { cx } from '../lib/cx'
import type { Mistake, SessionResult } from '../../shared/types'

// "Fix my mistakes": replays the QCM questions missed in earlier rounds.
// After each answer it shows the explanation and a link to the card that
// explains the question. A right answer clears the mistake; a wrong one keeps it.
export function FixMistakes() {
  const { id } = useParams()
  const navigate = useNavigate()
  const invalidate = useInvalidate()
  const { data, isLoading, isError, error, refetch } = useDeck(id)
  const mistakesQuery = useMistakes(id)
  const [round, setRound] = useState<Mistake[] | null>(null)
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [results, setResults] = useState<SessionResult[]>([])
  const [startedAt, setStartedAt] = useState(Date.now())
  const locked = useRef(false)

  useEffect(() => {
    if (mistakesQuery.data && round === null) setRound(mistakesQuery.data.items)
  }, [mistakesQuery.data, round])

  const item = round?.[index]
  const q = item?.question
  const done = round !== null && round.length > 0 && index >= round.length

  function pick(label: string) {
    if (picked !== null || locked.current || !item || !q) return
    const option = q.options.find((o) => o.label === label)
    if (!option) return
    locked.current = true
    setPicked(label)
    const correct = label === q.answer
    setResults((r) => [...r, { cardId: item.cardId, correct }])
    // Save right away; the round list stays as it was when the round started.
    saveMistakes(id!, [correct ? { cardId: item.cardId, correct: true } : { cardId: item.cardId, correct: false, chosen: `${option.label}) ${option.text}` }])
      .then(() => invalidate('mistakes'))
      .catch(() => {})
  }

  function next() {
    locked.current = false
    setPicked(null)
    setIndex((i) => i + 1)
  }

  async function restart() {
    locked.current = false
    setPicked(null)
    setIndex(0)
    setResults([])
    setStartedAt(Date.now())
    const fresh = await mistakesQuery.refetch()
    if (fresh.data) setRound(fresh.data.items)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (picked !== null) {
        if (e.key === 'Enter') {
          e.preventDefault()
          next()
        }
        return
      }
      if (!q) return
      const n = Number(e.key)
      if (n >= 1 && n <= 4) return pick(q.options[n - 1].label)
      const option = q.options.find((o) => o.label === e.key.toUpperCase())
      if (option) pick(option.label)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (isError) return <LoadError error={error} onRetry={() => void refetch()} title="Could not load this deck" />
  if (isLoading || !data || mistakesQuery.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }
  if (mistakesQuery.isError) {
    return (
      <StudyFrame title={data.deck.title} onExit={() => navigate(`/decks/${id}`)}>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-[16px] font-semibold">Could not load your mistakes</p>
          <Button className="mt-4" onClick={() => void mistakesQuery.refetch()}>
            Try again
          </Button>
        </div>
      </StudyFrame>
    )
  }
  if (round === null) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }
  if (round.length === 0) {
    return (
      <StudyFrame title={data.deck.title} onExit={() => navigate(`/decks/${id}`)}>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <span className="grid size-14 place-items-center rounded-card bg-success-soft text-success">
            <CheckCircle2 className="size-6" />
          </span>
          <p className="mt-4 text-[20px] font-semibold">No mistakes to fix</p>
          <p className="mt-1 max-w-sm text-[14px] text-muted">Wrong answers from a QCM round show up here. Play QCM mode and come back.</p>
          <Button className="mt-5" onClick={() => navigate(`/decks/${id}`)}>
            Back to deck
          </Button>
        </div>
      </StudyFrame>
    )
  }

  const fixed = results.filter((r) => r.correct).length

  return (
    <StudyFrame title={`Fix my mistakes — ${data.deck.title}`} progress={index / round.length} onExit={() => navigate(`/decks/${id}`)} right={!done && <span className="text-[13px] tabular-nums text-muted">{fixed} fixed</span>}>
      {done ? (
        <Summary deckId={data.deck.id} mode="fix" results={results} startedAt={startedAt} onAgain={restart} />
      ) : (
        <AnimatePresence mode="wait">
          {item && q && (
            <motion.div key={item.cardId + index} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="flex flex-1 flex-col">
              <div className="flex min-h-[170px] flex-col items-center justify-center rounded-[28px] bg-surface p-8 shadow-float sm:min-h-[200px]">
                <span className="text-[12.5px] font-medium text-faint">
                  Missed question {index + 1} of {round.length}
                </span>
                <p className="mt-4 text-balance text-center text-[24px] font-bold tracking-tight sm:text-[30px]">
                  <MathText text={q.question} />
                </p>
                {item.chosen && (
                  <p className="mt-3 rounded-full bg-danger-soft px-3 py-1 text-[12.5px] font-medium text-danger">
                    You answered <MathText text={item.chosen} /> last time
                  </p>
                )}
              </div>
              <div className="mt-4 grid gap-2.5">
                {q.options.map((option) => {
                  const isAnswer = option.label === q.answer
                  const isPicked = picked === option.label
                  const state = picked === null ? 'idle' : isAnswer ? 'correct' : isPicked ? 'wrong' : 'dim'
                  return (
                    <button
                      key={option.label}
                      type="button"
                      onClick={() => pick(option.label)}
                      disabled={picked !== null}
                      className={cx(
                        'flex min-h-[56px] items-center gap-3 rounded-[18px] border-2 bg-surface px-4 py-3 text-left text-[15px] leading-snug shadow-card transition-[border-color,background-color,transform,opacity] duration-200',
                        state === 'idle' && 'border-transparent hover:border-accent/50 hover:bg-accent-soft/40 active:scale-[0.99]',
                        state === 'correct' && 'border-success bg-success-soft',
                        state === 'wrong' && 'border-danger bg-danger-soft',
                        state === 'dim' && 'border-transparent opacity-50',
                      )}
                    >
                      <span className={cx('grid size-7 shrink-0 place-items-center rounded-[9px] text-[12.5px] font-semibold', state === 'correct' ? 'bg-success text-white' : state === 'wrong' ? 'bg-danger text-white' : 'bg-surface-2 text-muted')}>
                        {state === 'correct' ? <Check className="size-4" /> : state === 'wrong' ? <X className="size-4" /> : option.label}
                      </span>
                      <span className="flex-1">
                        <MathText text={option.text} />
                      </span>
                    </button>
                  )
                })}
              </div>
              {picked !== null && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cx('mt-4 rounded-[18px] p-4 text-[14px] leading-relaxed', picked === q.answer ? 'bg-success-soft' : 'bg-danger-soft')}>
                  {picked !== q.answer && (
                    <p className="font-semibold">
                      Correct answer: {q.answer}) <MathText text={q.correctText} />
                    </p>
                  )}
                  <p className={cx(picked !== q.answer && 'mt-1', 'text-muted')}>
                    <MathText text={q.explanation} />
                  </p>
                  {picked !== q.answer && (
                    <AiExplain
                      prompt={`Question: ${q.question}\nOptions:\n${q.options.map((o) => `${o.label}) ${o.text}`).join('\n')}\nCorrect answer: ${q.answer}) ${q.correctText}\nExplanation: ${q.explanation}\nI answered: ${picked}) ${q.options.find((o) => o.label === picked)?.text ?? ''}\nExplain why my answer is wrong and how to get the correct answer.`}
                    />
                  )}
                  {item.source ? (
                    <Link
                      to={`/decks/${item.source.deckId}?card=${item.source.cardId}`}
                      className="mt-3 flex items-start gap-2 rounded-tile bg-surface px-3 py-2.5 text-[13.5px] font-medium text-accent shadow-card transition-colors hover:bg-accent-soft"
                    >
                      <BookOpen className="mt-0.5 size-4 shrink-0" />
                      <span>
                        Review the card: <span className="underline underline-offset-2"><MathText text={item.source.term} /></span>
                        <span className="block text-[12.5px] font-normal text-muted">in {item.source.deckTitle}</span>
                      </span>
                    </Link>
                  ) : (
                    <Link
                      to={`/decks/${id}?card=${item.cardId}`}
                      className="mt-3 flex items-center gap-2 rounded-tile bg-surface px-3 py-2.5 text-[13.5px] font-medium text-accent shadow-card transition-colors hover:bg-accent-soft"
                    >
                      <BookOpen className="size-4 shrink-0" />
                      <span>Open this question card</span>
                    </Link>
                  )}
                  <div className="mt-3 flex justify-end">
                    <Button variant="primary" onClick={next}>
                      {index + 1 === round.length ? 'See results' : 'Next question'}
                    </Button>
                  </div>
                </motion.div>
              )}
              <p className="mt-4 text-center text-[12.5px] text-faint">{picked === null ? 'Press 1 to 4 or A to D to answer' : 'Press Enter for the next question'}</p>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </StudyFrame>
  )
}
