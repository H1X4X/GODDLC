import { Send, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import type { Card } from '../../shared/types'
import { api } from '../lib/api'
import { askAssistantInBrowser } from '../lib/assistantClient'
import { MathText } from './MathText'
import { Button, Dialog, Textarea } from './ui'

// "Ask AI" panel on a deck page. The browser sends the question to the AI
// service together with the deck cards (or falls back to the server route when
// a key is configured there); this component only keeps the chat on screen
// while the page is open.

type Msg = { role: 'user' | 'assistant'; content: string }

const IDEAS = ['Explique-moi ce chapitre simplement.', 'Donne-moi un exemple concret.', 'Quelles erreurs éviter à l’examen ?']

export function AssistantPanel({
  open,
  onClose,
  deckId,
  deckTitle,
  deckDescription,
  cards,
}: {
  open: boolean
  onClose: () => void
  deckId: string
  deckTitle: string
  deckDescription: string | null
  cards: Card[]
}) {
  const cardCount = cards.length
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [open, messages, busy, error])

  async function ask(text: string) {
    const question = text.trim()
    if (!question || busy) return
    setError('')
    setInput('')
    const next: Msg[] = [...messages, { role: 'user', content: question }]
    setMessages(next)
    setBusy(true)
    try {
      try {
        const answer = await askAssistantInBrowser({
          deckTitle,
          deckDescription,
          cards,
          question,
          history: next.slice(0, -1),
        })
        setMessages([...next, { role: 'assistant', content: answer }])
      } catch (browserError) {
        // Fallback to the server route: it handles configured providers
        // (ModelArk/custom keys) and can also answer when the browser's direct
        // calls were all rate-limited.
        try {
          const result = await api<{ answer: string }>(`/decks/${deckId}/assistant`, { method: 'POST', json: { question, history: next.slice(0, -1) } })
          setMessages([...next, { role: 'assistant', content: result.answer }])
        } catch (serverError) {
          const error = serverError instanceof Error ? serverError : browserError
          setError(error instanceof Error ? error.message : 'The assistant did not answer. Try again.')
        }
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Ask AI" description={cardCount ? `Questions about "${deckTitle}" — answers use the cards of this deck.` : `Questions about "${deckTitle}".`} width={620}>
      <div className="flex flex-col gap-4">
        <div ref={listRef} className="scrollbar-thin flex max-h-[46vh] min-h-[180px] flex-col gap-3 overflow-y-auto pr-1">
          {messages.length === 0 && (
            <div className="rounded-card bg-surface-2 p-4 text-[13.5px] text-muted">
              <p className="flex items-center gap-1.5 font-medium text-fg">
                <Sparkles className="size-4 text-accent" />
                Study helper
              </p>
              <p className="mt-1">Ask for an explanation, an example or a method. The assistant reads the cards of this deck to answer.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => void ask(idea)}
                    className="rounded-full border border-line-strong bg-surface px-3 py-1.5 text-[12.5px] font-medium text-fg transition-colors hover:border-accent hover:text-accent"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className="ml-10 self-end whitespace-pre-wrap rounded-[16px] rounded-br-[6px] bg-accent px-3.5 py-2.5 text-[13.5px] font-medium text-white">
                {m.content}
              </div>
            ) : (
              <div key={i} className="mr-6 self-start whitespace-pre-wrap rounded-[16px] rounded-bl-[6px] bg-surface-2 px-3.5 py-2.5 text-[13.5px] leading-relaxed">
                <MathText text={m.content} />
              </div>
            ),
          )}
          {busy && <p className="px-1 text-[13px] text-faint">Thinking…</p>}
          {error && <p className="rounded-tile bg-danger-soft px-3 py-2 text-[13px] text-danger">{error}</p>}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void ask(input)
          }}
          className="flex items-end gap-2 border-t border-line pt-3"
        >
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void ask(input)
              }
            }}
            placeholder="Ask about this deck…"
            aria-label="Your question"
            className="max-h-[140px] min-h-[44px] flex-1"
            rows={1}
          />
          <Button variant="primary" type="submit" loading={busy} disabled={!input.trim()}>
            <Send />
            Ask
          </Button>
        </form>
      </div>
    </Dialog>
  )
}
