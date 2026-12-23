import { AnimatePresence, motion } from 'motion/react'
import { Check, Eye, PenLine, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { LoadError } from '../components/LoadError'
import { MathText } from '../components/MathText'
import { StudyFrame } from '../components/Shell'
import { StudyNotice } from '../components/StudyNotice'
import { Summary, shuffle } from '../components/Summary'
import { Button, Spinner, Textarea } from '../components/ui'
import { useDeck } from '../lib/api'
import { cx } from '../lib/cx'
import { compareAnswer, type MatchVerdict } from '../../shared/matchAnswer'
import type { Card, SessionResult } from '../../shared/types'
import { withoutVideoCards } from '../../shared/video'

const ROUND = 10

function buildRound(cards: Card[]): Card[] {
  const now = Date.now()
  const prioritised = [...cards].sort((a, b) => {
    const dueA = a.progress.nextDue === null || a.progress.nextDue <= now ? 0 : 1
    const dueB = b.progress.nextDue === null || b.progress.nextDue <= now ? 0 : 1
    return dueA - dueB || a.progress.mastery - b.progress.mastery || Math.random() - 0.5
  })
  return shuffle(prioritised.slice(0, Math.min(ROUND, cards.length)))
}

type CheckState = { typed: string; verdict: MatchVerdict; similarity: number }

// "Write the answer" mode: the card term is shown, the student types the
// answer, sees how it compares to the card definition and marks it right or
// wrong. The suggested mark comes from compareAnswer().
export function Write() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, isLoading, isError, error, refetch } = useDeck(id)
  const [round, setRound] = useState(0)
  const studyCards = useMemo(() => (data ? withoutVideoCards(data.cards) : []), [data])
  const order = useMemo(() => buildRound(studyCards), [studyCards, round])
  const [index, setIndex] = useState(0)
  const [typed, setTyped] = useState('')
  const [check, setCheck] = useState<CheckState | null>(null)
  const [results, setResults] = useState<SessionResult[]>([])
  const [startedAt, setStartedAt] = useState(Date.now())

  const card = order[index]
  const done = Boolean(data) && order.length > 0 && index >= order.length
  const correctCount = results.filter((r) => r.correct).length

  function checkAnswer(showAnswerOnly = false) {
    if (!card || check !== null) return
    const value = showAnswerOnly ? '' : typed.trim()
    if (!showAnswerOnly && !value) return
    setCheck({ typed: value, ...compareAnswer(value, card.definition) })
    if (showAnswerOnly) setTyped('')
  }

  function mark(correct: boolean) {
    if (!card || check === null) return
    setResults((r) => [...r, { cardId: card.id, correct }])
    setCheck(null)
    setTyped('')
    setIndex((i) => i + 1)
  }

  function restart() {
    setRound((r) => r + 1)
    setIndex(0)
    setTyped('')
    setCheck(null)
    setResults([])
    setStartedAt(Date.now())
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done || !card || check === null) return
      // The textarea handles its own Enter to check the answer.
      if (e.target instanceof HTMLElement && e.target.closest('textarea, input')) return
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        mark(check.verdict !== 'miss')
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
        heading="No cards to write yet"
        description="Add cards to this deck, then come back to practise writing the answers."
        action={<Button onClick={() => navigate(`/decks/${id}`)}>Back to deck</Button>}
      />
    )
  }

  const suggestedRight = check ? check.verdict !== 'miss' : false

  return (
    <StudyFrame title={data.deck.title} progress={order.length ? index / order.length : 0} onExit={() => navigate(`/decks/${id}`)} right={!done && <span className="text-[13px] tabular-nums text-muted">{correctCount} correct</span>}>
      {done ? (
        <Summary deckId={data.deck.id} mode="write" results={results} startedAt={startedAt} onAgain={restart} />
      ) : (
        <AnimatePresence mode="wait">
          {card && (
            <motion.div key={card.id + index} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="flex flex-1 flex-col">
              <div className="flex min-h-[170px] flex-col items-center justify-center rounded-[28px] bg-surface p-8 shadow-float sm:min-h-[200px]">
                <span className="text-[12.5px] font-medium text-faint">
                  {index + 1} of {order.length}
                </span>
                {card.hasImage && <img src={`/api/decks/${data.deck.id}/cards/${card.id}/image`} alt="" className="mt-4 max-h-[140px] rounded-[16px] object-cover" />}
                <p className="mt-4 text-balance text-center text-[26px] font-bold tracking-tight sm:text-[34px]">
                  <MathText text={card.term} />
                </p>
                <p className="mt-3 text-[14px] text-muted">Type the answer</p>
              </div>

              {check === null ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    checkAnswer()
                  }}
                  className="mt-4 flex flex-col gap-3"
                >
                  <Textarea
                    key={card.id}
                    autoFocus
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault()
                        e.stopPropagation()
                        checkAnswer()
                      }
                    }}
                    placeholder="Write the answer in your own words…"
                    aria-label="Your answer"
                    className="min-h-[110px] text-[15px]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button variant="ghost" onClick={() => checkAnswer(true)}>
                      <Eye />
                      Show answer
                    </Button>
                    <Button variant="primary" type="submit" disabled={!typed.trim()}>
                      <PenLine />
                      Check answer
                    </Button>
                  </div>
                  <p className="text-center text-[12.5px] text-faint">Enter checks your answer. Shift+Enter adds a line.</p>
                </form>
              ) : (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 flex flex-col gap-3">
                  <div className={cx('rounded-[18px] p-4', check.verdict === 'match' ? 'bg-success-soft' : check.verdict === 'close' ? 'bg-warning-soft' : 'bg-danger-soft')}>
                    <p className="flex items-center gap-2 text-[14px] font-semibold">
                      {check.verdict === 'match' ? (
                        <>
                          <Check className="size-4 text-success" />
                          This matches the card.
                        </>
                      ) : check.verdict === 'close' ? (
                        <>Close to the card ({Math.round(check.similarity * 100)}% similar). Check the card answer below.</>
                      ) : check.typed ? (
                        <>
                          <X className="size-4 text-danger" />
                          This does not match the card.
                        </>
                      ) : (
                        'Answer revealed.'
                      )}
                    </p>
                    {check.typed && (
                      <div className="mt-2 rounded-tile bg-surface px-3 py-2 text-[14px]">
                        <p className="text-[12px] font-medium text-faint">Your answer</p>
                        <p className="mt-0.5 whitespace-pre-wrap">
                          <MathText text={check.typed} />
                        </p>
                      </div>
                    )}
                    <div className="mt-2 rounded-tile bg-surface px-3 py-2 text-[14px]">
                      <p className="text-[12px] font-medium text-faint">Card answer</p>
                      <p className="mt-0.5 whitespace-pre-wrap">
                        <MathText text={card.definition} />
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button onClick={() => mark(false)}>
                      <X />
                      Mark as wrong
                    </Button>
                    <Button variant={suggestedRight ? 'primary' : 'secondary'} onClick={() => mark(true)}>
                      <Check />
                      Mark as right
                    </Button>
                  </div>
                  <p className="text-center text-[12.5px] text-faint">Enter confirms the suggested mark ({suggestedRight ? 'right' : 'wrong'}).</p>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </StudyFrame>
  )
}
