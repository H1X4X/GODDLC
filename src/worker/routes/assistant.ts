import { Hono } from 'hono'

import { askAssistant, assistantConfigured, buildSystemPrompt, selectCards, type ChatMessage } from '../assistant'
import { privateJson } from '../auth'
import { readJsonObject } from '../body'
import type { AppContext } from '../env'
import { checkRateLimit } from '../rateLimit'

export const assistant = new Hono<AppContext>()

// Study assistant for one deck: answers a question with the deck cards as context.
assistant.post('/:id/assistant', async (c) => {
  const db = c.get('db')
  const ip = (c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local').slice(0, 100)
  const limit = await checkRateLimit(db, `assistant:${ip}`)
  if (!limit.ok) {
    c.header('Retry-After', String(limit.retryAfter))
    return c.json({ error: 'rate_limited', message: `Too many questions in a row. Try again in ${limit.retryAfter} seconds.` }, 429)
  }
  const owner = c.get('user').sub
  const deckId = c.req.param('id')
  const input = (await readJsonObject<{ question?: string; history?: ChatMessage[] }>(c)) ?? {}
  const question = input.question?.trim().slice(0, 1000)
  if (!question) return c.json({ error: 'Ask a question first.' }, 400)
  if (!assistantConfigured(c.env)) {
    return c.json({ error: 'assistant_not_configured', message: 'The AI assistant is not set up yet. Add ARK_API_KEY and ARK_MODEL to the server environment, then try again.' }, 503)
  }
  const deck = await db.prepare(`SELECT title, description FROM decks WHERE owner_sub = ? AND id = ?`).bind(owner, deckId).first<{ title: string; description: string | null }>()
  if (!deck) return c.json({ error: 'Not found.' }, 404)
  const rows = await db
    .prepare(`SELECT term, definition FROM cards WHERE owner_sub = ? AND deck_id = ? ORDER BY position ASC, created_at ASC`)
    .bind(owner, deckId)
    .all<{ term: string; definition: string }>()
  const cards = rows.results ?? []
  const history = (Array.isArray(input.history) ? input.history : [])
    .filter((m): m is ChatMessage => (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string')
    .slice(-6)
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 1500) }))
    .filter((m) => m.content)
  const result = await askAssistant(c.env, [
    { role: 'system', content: buildSystemPrompt(deck.title, deck.description, selectCards(cards, question)) },
    ...history,
    { role: 'user', content: question },
  ])
  if (!result.ok) return c.json({ error: result.error, message: result.message }, result.status as 502 | 503)
  return privateJson(c, { answer: result.answer })
})
