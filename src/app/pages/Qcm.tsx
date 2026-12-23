import { AnimatePresence, motion } from 'motion/react'
import { Check, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { AiExplain } from '../components/AiExplain'
import { LoadError } from '../components/LoadError'
import { MathText } from '../components/MathText'
import { StudyFrame } from '../components/Shell'
import { Summary, shuffle } from '../components/Summary'
import { Button, Spinner } from '../components/ui'
import { saveMistakes, useDeck, useInvalidate } from '../lib/api'
import { cx } from '../lib/cx'
import { parseQcm, type QcmQuestion } from '../../shared/qcm'
import type { Card, SessionResult } from '../../shared/types'
import { withoutVideoCards } from '../../shared/video'

const ROUND = 10

type RoundQuestion = { card: Card; qcm: QcmQuestion }
type Result = SessionResult & { chosen?: string }

function buildRound(cards: Card[]): RoundQuestion[] {
  const now = Date.now()
  const pool = cards
    .map((card) => ({ card, qcm: parseQcm(card.term, card.definition) }))
    .filter((item): item is RoundQuestion => item.qcm !== null)
  // Weak and due questions first, then the rest.
  pool.sort((a, b) => {
    const dueA = a.card.progress.nextDue === null || a.card.progress.nextDue <= now ? 0 : 1
    const dueB = b.card.progress.nextDue === null || b.card.progress.nextDue <= now ? 0 : 1
    return dueA - dueB || a.card.progress.mastery - b.card.progress.mastery || Math.random() - 0.5
  })
  return shuffle(pool.slice(0, Math.min(ROUND, pool.length)))
}

// QCM round: real A–D questions for decks whose cards use the QCM format.
// Wrong answers are saved when the round ends so "Fix my mistakes" can show them.
export function Qcm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const invalidate = useInvalidate()
  const { data, isLoading, isError, error, refetch } = useDeck(id)
  const [round, setRound] = useState(0)
  const questions = useMemo(() => (data ? buildRound(withoutVideoCards(data.cards)) : []), [data, round])
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [results, setResults] = useState<Result[]>([])
  const [startedAt, setStartedAt] = useState(Date.now())
  const saved = useRef(false)
  const locked = useRef(false)

  const question = questions[index]
  const done = Boolean(data) && questions.length > 0 && index >= questions.length
  const score = results.filter((r) => r.correct).length

  useEffect(() => {
    if (!done || !data || saved.current) return
    saved.current = true
    saveMistakes(data.deck.id, results)
      .then(() => invalidate('mistakes', 'deck'))
      .catch(() => {})
  }, [done, data, results, invalidate])

  function next() {
    locked.current = false
    setPicked(null)
    setIndex((i) => i + 1)
  }

  function pick(label: string) {
    if (picked !== null || locked.current || !question) return
    const option = question.qcm.options.find((o) => o.label === label)
    if (!option) return
    locked.current = true
    setPicked(label)
    const correct = label === question.qcm.answer
    setResults((r) => [...r, correct ? { cardId: question.card.id, correct } : { cardId: question.card.id, correct, chosen: `${option.label}) ${option.text}` }])
  }

  function restart() {
    locked.current = false
    saved.current = false
    setRound((r) => r + 1)
    setIndex(0)
    setPicked(null)
    setResults([])
    setStartedAt(Date.now())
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
      if (!question) return
      const n = Number(e.key)
      if (n >= 1 && n <= 4) return pick(question.qcm.options[n - 1].label)
      const option = question.qcm.options.find((o) => o.label === e.key.toUpperCase())
      if (option) pick(option.label)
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

  if (questions.length === 0) {
    return (
      <StudyFrame title={data.deck.title} onExit={() => navigate(`/decks/${id}`)}>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-[18px] font-semibold">No QCM questions in this deck</p>
          <p className="mt-2 max-w-md text-[14px] text-muted">QCM cards are written as: QCM — question — A) … | B) … | C) … | D) …, with (réponse B) at the end of the definition.</p>
          <Button className="mt-5" onClick={() => navigate(`/decks/${id}`)}>
            Back to deck
          </Button>
        </div>
      </StudyFrame>
    )
  }

  return (
    <StudyFrame title={data.deck.title} progress={index / questions.length} onExit={() => navigate(`/decks/${id}`)} right={!done && <span className="text-[13px] tabular-nums text-muted">{score} correct</span>}>
      {done ? (
        <Summary
          deckId={data.deck.id}
          mode="qcm"
          results={results}
          startedAt={startedAt}
          onAgain={restart}
          extra={<p className="mt-2 max-w-sm text-[13px] text-muted">Wrong answers are saved. Open “Fix my mistakes” on the deck page to see them again with the card that explains each one.</p>}
        />
      ) : (
        <AnimatePresence mode="wait">
          {question && (
            <motion.div key={question.card.id + index} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="flex flex-1 flex-col">
              <div className="flex min-h-[180px] flex-col items-center justify-center rounded-[28px] bg-surface p-8 shadow-float sm:min-h-[210px]">
                <span className="text-[12.5px] font-medium text-faint">
                  Question {index + 1} of {questions.length}
                </span>
                <p className="mt-4 text-balance text-center text-[24px] font-bold tracking-tight sm:text-[30px]">
                  <MathText text={question.qcm.question} />
                </p>
              </div>
              <div className="mt-4 grid gap-2.5">
                {question.qcm.options.map((option) => {
                  const isAnswer = option.label === question.qcm.answer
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
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cx('mt-4 rounded-[18px] p-4 text-[14px] leading-relaxed', picked === question.qcm.answer ? 'bg-success-soft' : 'bg-danger-soft')}>
                  {picked !== question.qcm.answer && (
                    <p className="font-semibold">
                      Correct answer: {question.qcm.answer}) <MathText text={question.qcm.correctText} />
                    </p>
                  )}
                  <p className={cx(picked !== question.qcm.answer && 'mt-1', 'text-muted')}>
                    <MathText text={question.qcm.explanation} />
                  </p>
                  {picked !== question.qcm.answer && (
                    <AiExplain
                      prompt={`Question: ${question.qcm.question}\nOptions:\n${question.qcm.options.map((o) => `${o.label}) ${o.text}`).join('\n')}\nCorrect answer: ${question.qcm.answer}) ${question.qcm.correctText}\nExplanation: ${question.qcm.explanation}\nI answered: ${picked}) ${question.qcm.options.find((o) => o.label === picked)?.text ?? ''}\nExplain why my answer is wrong and how to get the correct answer.`}
                    />
                  )}
                  <div className="mt-3 flex justify-end">
                    <Button variant="primary" onClick={next}>
                      {index + 1 === questions.length ? 'See results' : 'Next question'}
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
