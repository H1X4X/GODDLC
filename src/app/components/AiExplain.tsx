import { RotateCcw, Sparkles } from 'lucide-react'
import { useState } from 'react'

import { askAi } from '../lib/assistantClient'
import { MathText } from './MathText'
import { Button } from './ui'

// Small inline "Ask AI why" helper used after a wrong QCM answer.
export function AiExplain({ prompt }: { prompt: string }) {
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')

  async function run() {
    setState('loading')
    setError('')
    try {
      const reply = await askAi([
        {
          role: 'system',
          content:
            'You are a patient maths tutor inside a flashcard app. Explain briefly and clearly (2 to 5 short sentences), in the language of the question (French if French). Say why the wrong answer is wrong and how to get the correct one. Write math in plain text like u_n, a/b, x^2, sqrt(), no LaTeX, no bold, no headers.',
        },
        { role: 'user', content: prompt.slice(0, 4000) },
      ])
      setAnswer(reply)
      setState('done')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The AI did not answer. Try again.')
      setState('error')
    }
  }

  if (state === 'done') {
    return (
      <div className="mt-3 rounded-tile bg-accent-soft px-3 py-2.5 text-[13px] leading-relaxed text-fg">
        <p className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-accent">
          <Sparkles className="size-3.5" />
          AI explanation
        </p>
        <p className="whitespace-pre-wrap">
          <MathText text={answer} />
        </p>
        <button
          type="button"
          onClick={() => void run()}
          className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-accent hover:text-accent-deep"
        >
          <RotateCcw className="size-3" />
          Explain again
        </button>
      </div>
    )
  }

  return (
    <div className="mt-3">
      <Button size="sm" variant="secondary" loading={state === 'loading'} onClick={() => void run()}>
        <Sparkles />
        {state === 'loading' ? 'Thinking…' : 'Ask AI why'}
      </Button>
      {state === 'error' && <p className="mt-1.5 text-[12.5px] text-danger">{error}</p>}
    </div>
  )
}
