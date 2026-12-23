import {
  buildSystemPrompt,
  KEYLESS_PROVIDERS,
  selectCards,
  type AssistantCard,
  type ChatMessage,
} from '../../shared/assistant'
import type { Card } from '../../shared/types'

// Calls the keyless OpenAI-compatible providers straight from the browser so
// each visitor uses their own IP quota (the deployed Worker's shared egress IP
// is usually rate-limited by these free services). Falls through the provider
// list until one answers.

const PROVIDER_TIMEOUT_MS = 12_000

type AiMessage = { role: 'system' | 'user' | 'assistant'; content: string }

function answerFrom(data: { choices?: { message?: { content?: string | { text?: string }[] } }[] }): string {
  const content = data.choices?.[0]?.message?.content
  return (typeof content === 'string' ? content : Array.isArray(content) ? content.map((part) => part.text ?? '').join('') : '').trim().slice(0, 6000)
}

/** Send any chat messages through the keyless provider chain. */
export async function askAi(messages: AiMessage[]): Promise<string> {
  let sawBusy = false
  const deadline = Date.now() + 22_000
  for (const provider of KEYLESS_PROVIDERS) {
    const remaining = deadline - Date.now()
    if (remaining < 1200) break
    let response: Response
    try {
      response = await fetch(provider.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model: provider.model, messages, temperature: 0.3, max_tokens: 900 }),
        signal: AbortSignal.timeout(Math.min(PROVIDER_TIMEOUT_MS, remaining)),
      })
    } catch {
      continue
    }
    if (!response.ok) {
      if (response.status === 429 || response.status === 402 || response.status === 503) sawBusy = true
      continue
    }
    try {
      const answer = answerFrom((await response.json()) as Parameters<typeof answerFrom>[0])
      if (answer) return answer
    } catch {
      /* try the next provider */
    }
  }
  throw new Error(
    sawBusy
      ? 'The AI assistant is busy right now. Try again in a few seconds.'
      : 'The AI service did not answer. Try again in a moment.',
  )
}

export async function askAssistantInBrowser(input: {
  deckTitle: string
  deckDescription: string | null
  cards: Card[]
  question: string
  history: ChatMessage[]
}): Promise<string> {
  const cards: AssistantCard[] = input.cards.map((card) => ({ term: card.term, definition: card.definition }))
  const messages: AiMessage[] = [
    { role: 'system', content: buildSystemPrompt(input.deckTitle, input.deckDescription, selectCards(cards, input.question)) },
    ...input.history.slice(-6).map((message) => ({ role: message.role, content: message.content.trim().slice(0, 1500) })).filter((message) => message.content),
    { role: 'user', content: input.question },
  ]
  return askAi(messages)
}

/** Extract the first JSON array/object from a model reply (which may be fenced). */
export function parseAiJson<T>(text: string): T | null {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim()
  const start = cleaned.search(/[[{]/)
  if (start === -1) return null
  const open = cleaned[start]
  const close = open === '[' ? ']' : '}'
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === open) depth++
    else if (ch === close) {
      depth--
      if (depth === 0) {
        try {
          return JSON.parse(cleaned.slice(start, i + 1)) as T
        } catch {
          return null
        }
      }
    }
  }
  return null
}
