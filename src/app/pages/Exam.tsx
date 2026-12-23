import { Check, ChevronLeft, ChevronRight, Clock, RotateCcw, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { LoadError } from '../components/LoadError'
import { MathText } from '../components/MathText'
import { StudyFrame } from '../components/Shell'
import { shuffle } from '../components/Summary'
import { Button, Spinner } from '../components/ui'
import { recordSession, saveMistakes, useDeck, useInvalidate } from '../lib/api'
import { cx } from '../lib/cx'
import { useI18n } from '../lib/i18n'
import { parseQcm, type QcmQuestion } from '../../shared/qcm'
import type { Card, SessionResult } from '../../shared/types'
import { withoutVideoCards } from '../../shared/video'

const EXAM_SECONDS = 10 * 60
const MAX_QUESTIONS = 20

type ExamQuestion = { card: Card; qcm: QcmQuestion }

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

// Timed exam: shuffled QCM questions, answers stay changeable until submit,
// then corrections with the explanation and the card to review. Wrong answers
// also feed "Fix my mistakes".
export function Exam() {
  const { id } = useParams()
  const navigate = useNavigate()
  const invalidate = useInvalidate()
  const { t } = useI18n()
  const { data, isLoading, isError, error, refetch } = useDeck(id)
  const allQuestions = useMemo(() => {
    if (!data) return [] as ExamQuestion[]
    return withoutVideoCards(data.cards)
      .map((card) => ({ card, qcm: parseQcm(card.term, card.definition) }))
      .filter((item): item is ExamQuestion => item.qcm !== null)
  }, [data])

  const [phase, setPhase] = useState<'intro' | 'running' | 'done'>('intro')
  const [questions, setQuestions] = useState<ExamQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [index, setIndex] = useState(0)
  const [timeLeft, setTimeLeft] = useState(EXAM_SECONDS)
  const [elapsed, setElapsed] = useState(0)
  const [startedAt, setStartedAt] = useState(0)
  const [results, setResults] = useState<SessionResult[] | null>(null)

  function start() {
    setQuestions(shuffle(allQuestions).slice(0, MAX_QUESTIONS))
    setAnswers({})
    setIndex(0)
    setTimeLeft(EXAM_SECONDS)
    setElapsed(0)
    setResults(null)
    setStartedAt(Date.now())
    setPhase('running')
  }

  function submitExam() {
    if (phase !== 'running' || !data) return
    const used = Math.min(EXAM_SECONDS, Math.max(1, Math.round((Date.now() - startedAt) / 1000)))
    const sessionResults: SessionResult[] = questions.map((q) => ({
      cardId: q.card.id,
      correct: answers[q.card.id] === q.qcm.answer,
    }))
    setElapsed(used)
    setResults(sessionResults)
    setPhase('done')
    recordSession(data.deck.id, 'exam', sessionResults, used * 1000)
      .then(() => invalidate('deck', 'decks', 'stats', 'me', 'review'))
      .catch(() => {})
    const wrong = questions
      .filter((q) => answers[q.card.id] !== q.qcm.answer)
      .map((q) => {
        const label = answers[q.card.id]
        const option = label ? q.qcm.options.find((o) => o.label === label) : undefined
        return { cardId: q.card.id, correct: false, chosen: label ? `${label}) ${option?.text ?? ''}` : '' }
      })
    if (wrong.length > 0) {
      saveMistakes(data.deck.id, wrong)
        .then(() => invalidate('mistakes', 'deck'))
        .catch(() => {})
    }
  }

  useEffect(() => {
    if (phase !== 'running') return
    const timer = window.setInterval(() => setTimeLeft((v) => Math.max(0, v - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [phase])

  useEffect(() => {
    if (phase === 'running' && timeLeft === 0) submitExam()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, phase])

  const question = questions[index]
  useEffect(() => {
    if (phase !== 'running') return
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
      if (!question) return
      const n = Number(e.key)
      if (n >= 1 && n <= 4) setAnswers((a) => ({ ...a, [question.card.id]: question.qcm.options[n - 1].label }))
      else {
        const option = question.qcm.options.find((o) => o.label === e.key.toUpperCase())
        if (option) setAnswers((a) => ({ ...a, [question.card.id]: option.label }))
      }
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(questions.length - 1, i + 1))
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, question, questions.length])

  if (isError) return <LoadError error={error} onRetry={() => void refetch()} title="Could not load this deck" />
  if (isLoading || !data) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }

  if (allQuestions.length === 0) {
    return (
      <StudyFrame title={`Exam — ${data.deck.title}`} onExit={() => navigate(`/decks/${id}`)}>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-[18px] font-semibold">No QCM questions in this deck</p>
          <p className="mt-2 max-w-md text-[14px] text-muted">Exam mode uses the QCM cards of a deck. Try the QCM Analyse S1 or QCM Algèbre S1 deck.</p>
          <Button className="mt-5" onClick={() => navigate(`/decks/${id}`)}>
            Back to deck
          </Button>
        </div>
      </StudyFrame>
    )
  }

  const correctCount = results?.filter((r) => r.correct).length ?? 0
  const total = results?.length ?? 0
  const accuracy = total ? Math.round((correctCount / total) * 100) : 0

  return (
    <StudyFrame
      title={`Exam — ${data.deck.title}`}
      progress={phase === 'running' ? (index + 1) / questions.length : undefined}
      onExit={() => navigate(`/decks/${id}`)}
      right={
        phase === 'running' ? (
          <span className={cx('inline-flex items-center gap-1.5 text-[13px] font-semibold tabular-nums', timeLeft <= 60 ? 'text-danger' : 'text-muted')}>
            <Clock className="size-3.5" />
            {formatTime(timeLeft)}
          </span>
        ) : undefined
      }
    >
      {phase === 'intro' && (
        <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center text-center">
          <span className="grid size-16 place-items-center rounded-card bg-accent-soft text-accent">
            <Clock className="size-7" />
          </span>
          <h1 className="mt-5 text-[28px] font-bold tracking-[-0.02em]">{t('Exam mode')}</h1>
          <p className="mt-2 max-w-md text-[14.5px] leading-relaxed text-muted">
            {Math.min(allQuestions.length, MAX_QUESTIONS)} QCM questions, shuffled, with a {Math.round(EXAM_SECONDS / 60)}-minute timer. You can change answers until you submit; corrections
            and explanations come at the end.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => navigate(`/decks/${id}`)}>{t('Back to deck')}</Button>
            <Button variant="primary" onClick={start}>
              {t('Start exam')}
            </Button>
          </div>
        </div>
      )}

      {phase === 'running' && question && (
        <div className="flex flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-muted">
            <span>
              Question {index + 1} of {questions.length}
            </span>
            <span>
              {Object.keys(answers).length} of {questions.length} answered
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Questions">
            {questions.map((q, i) => {
              const answered = Boolean(answers[q.card.id])
              return (
                <button
                  key={q.card.id}
                  type="button"
                  aria-label={`Question ${i + 1}${answered ? ', answered' : ''}`}
                  onClick={() => setIndex(i)}
                  className={cx(
                    'grid size-7 place-items-center rounded-[9px] text-[11.5px] font-semibold tabular-nums transition-colors',
                    i === index ? 'bg-accent text-white' : answered ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted hover:text-fg',
                  )}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex min-h-[150px] flex-col items-center justify-center rounded-[28px] bg-surface p-7 text-center shadow-float sm:min-h-[180px]">
            <p className="text-balance text-[22px] font-bold tracking-tight sm:text-[27px]">
              <MathText text={question.qcm.question} />
            </p>
          </div>
          <div className="mt-4 grid gap-2.5">
            {question.qcm.options.map((option) => {
              const picked = answers[question.card.id] === option.label
              return (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setAnswers((a) => ({ ...a, [question.card.id]: option.label }))}
                  className={cx(
                    'flex min-h-[54px] items-center gap-3 rounded-[18px] border-2 bg-surface px-4 py-3 text-left text-[15px] leading-snug shadow-card transition-[border-color,background-color,transform] duration-200 active:scale-[0.99]',
                    picked ? 'border-accent bg-accent-soft' : 'border-transparent hover:border-accent/50 hover:bg-accent-soft/40',
                  )}
                >
                  <span className={cx('grid size-7 shrink-0 place-items-center rounded-[9px] text-[12.5px] font-semibold', picked ? 'bg-accent text-white' : 'bg-surface-2 text-muted')}>
                    {option.label}
                  </span>
                  <span className="flex-1">
                    <MathText text={option.text} />
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <Button onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>
              <ChevronLeft />
              {t('Previous')}
            </Button>
            <p className="hidden text-[12.5px] text-faint sm:block">1–4 or A–D to answer · arrows to move</p>
            {index + 1 < questions.length ? (
              <Button variant="primary" onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}>
                {t('Next')}
                <ChevronRight />
              </Button>
            ) : (
              <Button variant="primary" onClick={submitExam}>
                {t('Submit exam')}
              </Button>
            )}
          </div>
        </div>
      )}

      {phase === 'done' && results && (
        <div className="mx-auto flex w-full max-w-[720px] flex-1 flex-col">
          <div className="rounded-card bg-surface p-6 text-center shadow-float">
            <p className="text-[13px] font-medium text-muted">{t('Exam finished')}</p>
            <p className="mt-1 text-[46px] font-bold leading-none tracking-tight tabular-nums">{accuracy}%</p>
            <p className="mt-2 text-[14px] text-muted">
              {correctCount} of {total} correct · {formatTime(elapsed)} used
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button onClick={() => navigate(`/decks/${id}`)}>{t('Back to deck')}</Button>
              {total - correctCount > 0 && <Button onClick={() => navigate(`/decks/${id}/fix`)}>{t('Fix my mistakes')}</Button>}
              <Button variant="primary" onClick={start}>
                <RotateCcw />
                {t('Retry')}
              </Button>
            </div>
          </div>

          <h2 className="mt-6 text-[14px] font-semibold text-muted">{t('Corrections')}</h2>
          <ul className="mt-3 flex flex-col gap-2.5">
            {questions.map((q, i) => {
              const picked = answers[q.card.id]
              const correct = picked === q.qcm.answer
              const chosenOption = picked ? q.qcm.options.find((o) => o.label === picked) : undefined
              return (
                <li key={q.card.id} className={cx('rounded-card border-l-4 bg-surface p-4 shadow-card', correct ? 'border-success' : 'border-danger')}>
                  <div className="flex items-start gap-3">
                    <span className={cx('grid size-6 shrink-0 place-items-center rounded-[8px] text-[12px] font-semibold', correct ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
                      {correct ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold leading-snug">
                        {i + 1}. <MathText text={q.qcm.question} />
                      </p>
                      {!correct && (
                        <p className="mt-1.5 text-[13px] text-danger">
                          Your answer: {picked ? `${picked}) ` : 'not answered'}
                          <MathText text={chosenOption?.text ?? '—'} />
                        </p>
                      )}
                      <p className="mt-1 text-[13px] font-medium text-success">
                        Correct: {q.qcm.answer}) <MathText text={q.qcm.correctText} />
                      </p>
                      <p className="mt-1 text-[13px] leading-relaxed text-muted">
                        <MathText text={q.qcm.explanation} />
                      </p>
                      <Link to={`/decks/${id}?card=${q.card.id}`} className="mt-2 inline-block text-[12.5px] font-semibold text-accent underline-offset-2 hover:underline">
                        Open this card
                      </Link>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </StudyFrame>
  )
}
