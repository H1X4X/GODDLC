import type { Env } from './env'

// Study assistant. The Worker calls an OpenAI-compatible chat completions API
// (BytePlus ModelArk by default) and keeps the API key on the server. The
// system prompt gives the model the cards of the current deck so answers stay
// on the course. Math is requested in the same plain notation as the cards, so
// MathText can lay it out as formulas.

export type ChatMessage = { role: 'user' | 'assistant'; content: string }

type Card = { term: string; definition: string }

const DEFAULT_BASE_URL = 'https://ark.volces.com/api/v3'
const MAX_CARDS = 16
const MAX_CONTEXT_CHARS = 7000

export function assistantConfigured(env: Env): boolean {
  return Boolean(env.ARK_API_KEY && env.ARK_MODEL)
}

function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/** Pick the cards that best match the question, then fill with the deck order. */
export function selectCards(cards: Card[], question: string): Card[] {
  const words = [...new Set(fold(question).split(/[^a-z0-9]+/).filter((w) => w.length > 2))]
  const scored = cards.map((card, index) => {
    const text = fold(`${card.term} ${card.definition}`)
    let score = 0
    for (const word of words) if (text.includes(word)) score++
    return { card, index, score }
  })
  // Matching cards first (best match first), then the rest of the deck in order.
  const relevant = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score || a.index - b.index)
  const rest = scored.filter((s) => s.score === 0)
  const picked: Card[] = []
  let used = 0
  for (const item of [...relevant, ...rest]) {
    if (picked.length >= MAX_CARDS) break
    const line = `${item.card.term}: ${item.card.definition}`
    if (picked.length > 0 && used + line.length > MAX_CONTEXT_CHARS) continue
    picked.push(item.card)
    used += line.length
  }
  return picked
}

export function buildSystemPrompt(title: string, description: string | null, cards: Card[]): string {
  const list = cards.map((c) => `- ${c.term}: ${c.definition}`).join('\n')
  return [
    `You are the study assistant in Parcoeur, a flashcard app. The student is studying the deck "${title}".${description ? ` Deck description: ${description}` : ''}`,
    'Help the student understand the course. Answer in the language of the question (French for French course content). Be short and clear: 2 to 6 sentences, or a few short lines.',
    "Use the deck cards below as the main source. If the answer is not in the cards, say so, then give a short general explanation.",
    'Write math in plain text like the cards: u_n, u_{n+1}, a/b, √(...), x^n, lim_{x→0}, Σ_{i=1}^n, e^{iθ}. Do not use LaTeX or dollar signs. Do not use Markdown headers or bold.',
    cards.length ? `Deck cards:\n${list}` : 'This deck has no cards yet. Tell the student to add cards first.',
  ].join('\n')
}

type AssistantResult = { ok: true; answer: string } | { ok: false; status: number; error: string; message: string }

export async function askAssistant(env: Env, messages: { role: 'system' | 'user' | 'assistant'; content: string }[]): Promise<AssistantResult> {
  if (!assistantConfigured(env)) {
    return { ok: false, status: 503, error: 'assistant_not_configured', message: 'The AI assistant is not set up yet. Add ARK_API_KEY and ARK_MODEL to the server environment, then try again.' }
  }
  const base = (env.ARK_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '')
  let response: Response
  try {
    response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.ARK_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: env.ARK_MODEL, messages, temperature: 0.3, max_tokens: 900 }),
      signal: AbortSignal.timeout(30_000),
    })
  } catch (error) {
    console.error('assistant: request failed', error)
    return { ok: false, status: 502, error: 'assistant_unreachable', message: 'The AI service did not answer. Check your connection and try again.' }
  }
  if (!response.ok) {
    console.error('assistant: provider error', response.status, (await response.text()).slice(0, 300))
    if (response.status === 401 || response.status === 403) {
      return { ok: false, status: 502, error: 'assistant_auth', message: 'The AI service refused the API key. Check ARK_API_KEY and ARK_MODEL.' }
    }
    return { ok: false, status: 502, error: 'assistant_failed', message: `The AI service returned an error (${response.status}). Try again.` }
  }
  let data: { choices?: { message?: { content?: string | { text?: string }[] } }[] }
  try {
    data = (await response.json()) as typeof data
  } catch {
    return { ok: false, status: 502, error: 'assistant_failed', message: 'The AI service sent an unexpected reply. Try again.' }
  }
  const content = data.choices?.[0]?.message?.content
  const answer = (typeof content === 'string' ? content : Array.isArray(content) ? content.map((part) => part.text ?? '').join('') : '').trim().slice(0, 6000)
  if (!answer) return { ok: false, status: 502, error: 'assistant_empty', message: 'The assistant sent an empty answer. Try again.' }
  return { ok: true, answer }
}
