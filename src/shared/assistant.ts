// Shared prompt-building logic for the study assistant. The browser calls the
// keyless public AI endpoints directly (each visitor's own IP gets its own
// quota), while the Worker keeps the same logic for ModelArk/custom providers
// and as a fallback.

export type ChatMessage = { role: 'user' | 'assistant'; content: string }

export type AssistantCard = { term: string; definition: string }

export type KeylessProvider = { name: string; url: string; model: string }

export const MAX_ASSISTANT_CARDS = 16
export const MAX_ASSISTANT_CONTEXT_CHARS = 7000

// Keyless, OpenAI-compatible endpoints. They are free public services with
// per-IP limits, so the assistant falls through to the next one when a provider
// is busy or unreachable.
export const KEYLESS_PROVIDERS: KeylessProvider[] = [
  { name: 'kilo', url: 'https://ai-gateway.kilo.ai/api/v1/chat/completions', model: 'kilo-auto/free' },
  { name: 'ovh', url: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model: 'Qwen3.8-27B' },
  { name: 'free.ai', url: 'https://api.free.ai/v1/chat/completions', model: 'mistral' },
  { name: 'pollinations', url: 'https://text.pollinations.ai/openai', model: 'openai-fast' },
]

function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/** Pick the cards that best match the question, then fill with the deck order. */
export function selectCards(cards: AssistantCard[], question: string): AssistantCard[] {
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
  const picked: AssistantCard[] = []
  let used = 0
  for (const item of [...relevant, ...rest]) {
    if (picked.length >= MAX_ASSISTANT_CARDS) break
    const line = `${item.card.term}: ${item.card.definition}`
    if (picked.length > 0 && used + line.length > MAX_ASSISTANT_CONTEXT_CHARS) continue
    picked.push(item.card)
    used += line.length
  }
  return picked
}

export function buildSystemPrompt(title: string, description: string | null, cards: AssistantCard[]): string {
  const list = cards.map((c) => `- ${c.term}: ${c.definition}`).join('\n')
  return [
    `You are the study assistant in Parcoeur, a flashcard app. The student is studying the deck "${title}".${description ? ` Deck description: ${description}` : ''}`,
    'Help the student understand the course. Answer in the language of the question (French for French course content). Be short and clear: 2 to 6 sentences, or a few short lines.',
    "Use the deck cards below as the main source. If the answer is not in the cards, say so, then give a short general explanation.",
    'Write math in plain text like the cards: u_n, u_{n+1}, a/b, √(...), x^n, lim_{x→0}, Σ_{i=1}^n, e^{iθ}. Do not use LaTeX or dollar signs. Do not use Markdown headers or bold.',
    cards.length ? `Deck cards:\n${list}` : 'This deck has no cards yet. Tell the student to add cards first.',
  ].join('\n')
}
