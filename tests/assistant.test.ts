import { afterEach, expect, test } from 'bun:test'
import { askAssistant, assistantConfigured, buildSystemPrompt, selectCards } from '../src/worker/assistant'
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

test('the assistant reports a clear error when no key is set', async () => {
  const env = {} as Env
  expect(assistantConfigured(env)).toBe(false)
  const result = await askAssistant(env, [{ role: 'user', content: 'Bonjour' }])
  expect(result.ok).toBe(false)
  if (!result.ok) {
    expect(result.status).toBe(503)
    expect(result.error).toBe('assistant_not_configured')
  }
})

test('the assistant calls the chat completions API and returns the answer', async () => {
  let call: { url: string; init: RequestInit } | null = null
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    call = { url: String(input), init: init ?? {} }
    return new Response(JSON.stringify({ choices: [{ message: { content: '  La limite vaut 1/2.  ' } }] }), { status: 200, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  const env = { ARK_API_KEY: 'test-key', ARK_MODEL: 'test-model' } as Env
  expect(assistantConfigured(env)).toBe(true)
  const result = await askAssistant(env, [{ role: 'user', content: 'Question' }])
  expect(result).toEqual({ ok: true, answer: 'La limite vaut 1/2.' })
  expect(call!.url).toBe('https://ark.volces.com/api/v3/chat/completions')
  expect((call!.init.headers as Record<string, string>).authorization).toBe('Bearer test-key')
  expect(JSON.parse(String(call!.init.body)).model).toBe('test-model')
})
