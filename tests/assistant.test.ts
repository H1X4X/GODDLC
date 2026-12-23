import { afterEach, expect, test } from 'bun:test'
import { askAssistant, assistantConfigured, buildSystemPrompt, selectCards } from '../src/worker/assistant'
import { askAssistantInBrowser } from '../src/app/lib/assistantClient'
import type { Card } from '../src/shared/types'
import type { Env } from '../src/worker/env'

const originalFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = originalFetch
})

const cards = [
  { term: 'Suite majorée', definition: 'Il existe M tel que u_n ≤ M pour tout n.' },
  { term: 'Théorème des gendarmes', definition: 'Si u_n ≤ v_n ≤ w_n et u_n, w_n → ℓ, alors v_n → ℓ.' },
  { term: 'Dérivée en x_0', definition: 'f′(x_0) = lim_{x→x_0} (f(x) − f(x_0))/(x − x_0).' },
]

test('cards that match the question come first in the context', () => {
  const picked = selectCards(cards, 'Comment appliquer le théorème des gendarmes ?')
  expect(picked[0].term).toBe('Théorème des gendarmes')
  expect(picked.length).toBe(3)
  const only = selectCards(cards, 'gendarmes')
  expect(only.length).toBe(3)
})

test('the system prompt carries the deck and asks for plain math notation', () => {
  const prompt = buildSystemPrompt('Analyse S1 — Suites', 'Suites et limites', cards)
  expect(prompt).toContain('Analyse S1 — Suites')
  expect(prompt).toContain('Théorème des gendarmes')
  expect(prompt).toContain('Do not use LaTeX')
})

const completion = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200, headers: { 'content-type': 'application/json' } })

test('the assistant works without a key through the keyless provider chain', async () => {
  const calls: { url: string; init: RequestInit }[] = []
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} })
    return completion('  La limite vaut 1/2.  ')
  }) as typeof fetch
  const env = {} as Env
  expect(assistantConfigured(env)).toBe(true)
  const result = await askAssistant(env, [{ role: 'user', content: 'Question' }])
  expect(result).toEqual({ ok: true, answer: 'La limite vaut 1/2.' })
  expect(calls[0].url).toBe('https://ai-gateway.kilo.ai/api/v1/chat/completions')
  expect((calls[0].init.headers as Record<string, string>).authorization).toBeUndefined()
  expect(JSON.parse(String(calls[0].init.body)).model).toBe('kilo-auto/free')
})

test('the assistant falls back to the next provider when one is busy', async () => {
  const calls: string[] = []
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input)
    calls.push(url)
    if (calls.length === 1) return new Response('slow down', { status: 429 })
    return completion('Réponse du second service.')
  }) as typeof fetch
  const result = await askAssistant({} as Env, [{ role: 'user', content: 'Question' }])
  expect(result).toEqual({ ok: true, answer: 'Réponse du second service.' })
  expect(calls).toHaveLength(2)
  expect(calls[1]).toContain('ovh.net')
})

test('the assistant calls ModelArk when ARK keys are set', async () => {
  let call: { url: string; init: RequestInit } | null = null
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    call = { url: String(input), init: init ?? {} }
    return completion('  La limite vaut 1/2.  ')
  }) as typeof fetch
  const env = { ARK_API_KEY: 'test-key', ARK_MODEL: 'test-model' } as Env
  expect(assistantConfigured(env)).toBe(true)
  const result = await askAssistant(env, [{ role: 'user', content: 'Question' }])
  expect(result).toEqual({ ok: true, answer: 'La limite vaut 1/2.' })
  expect(call!.url).toBe('https://ark.volces.com/api/v3/chat/completions')
  expect((call!.init.headers as Record<string, string>).authorization).toBe('Bearer test-key')
  expect(JSON.parse(String(call!.init.body)).model).toBe('test-model')
})

test('the assistant reports a busy chain as a retryable error', async () => {
  globalThis.fetch = (async () => new Response('slow down', { status: 429 })) as typeof fetch
  const result = await askAssistant({} as Env, [{ role: 'user', content: 'Question' }])
  expect(result.ok).toBe(false)
  if (!result.ok) {
    expect(result.status).toBe(503)
    expect(result.error).toBe('assistant_busy')
  }
})

test('the browser assistant calls the keyless providers directly with deck context', async () => {
  let call: { url: string; body: { model: string; messages: { role: string; content: string }[] } } | null = null
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    call = { url: String(input), body: JSON.parse(String(init?.body)) }
    return completion('  Réponse en ligne.  ')
  }) as typeof fetch
  const answer = await askAssistantInBrowser({
    deckTitle: 'Analyse S1 — Suites',
    deckDescription: 'Suites et limites',
    cards: cards as unknown as Card[],
    question: 'Théorème des gendarmes ?',
    history: [],
  })
  expect(answer).toBe('Réponse en ligne.')
  expect(call!.url).toBe('https://ai-gateway.kilo.ai/api/v1/chat/completions')
  expect(call!.body.model).toBe('kilo-auto/free')
  expect(call!.body.messages[0].role).toBe('system')
  expect(call!.body.messages[0].content).toContain('Théorème des gendarmes')
  expect(call!.body.messages.at(-1)).toEqual({ role: 'user', content: 'Théorème des gendarmes ?' })
})
