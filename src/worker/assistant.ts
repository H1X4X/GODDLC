import type { Env } from './env'
import { buildSystemPrompt, KEYLESS_PROVIDERS, selectCards, type ChatMessage } from '../shared/assistant'

// Server-side study assistant. When ARK_API_KEY and ARK_MODEL are configured it
// uses BytePlus ModelArk (the key stays on the server), or
// AI_BASE_URL/AI_MODEL/AI_API_KEY when AI_BASE_URL is set. Otherwise it tries
// the keyless public endpoints. The browser normally calls the keyless chain
// directly (the visitor's own IP has its own quota); this Worker path is the
// server-side fallback for visitors whose browser calls fail.

export { buildSystemPrompt, selectCards, type ChatMessage }

type Provider = {
  name: string
  url: string
  headers: Record<string, string>
  model: string
}

const DEFAULT_ARK_BASE_URL = 'https://ark.volces.com/api/v3'
const PROVIDER_TIMEOUT_MS = 12_000

function providersFor(env: Env): Provider[] {
  const arkKey = env.ARK_API_KEY?.trim()
  const arkModel = env.ARK_MODEL?.trim()
  if (arkKey && arkModel) {
    const base = (env.ARK_BASE_URL?.trim() || DEFAULT_ARK_BASE_URL).replace(/\/+$/, '')
    return [
      {
        name: 'ark',
        url: `${base}/chat/completions`,
        headers: { authorization: `Bearer ${arkKey}`, 'content-type': 'application/json' },
        model: arkModel,
      },
    ]
  }
  if (env.AI_BASE_URL?.trim()) {
    const token = env.AI_API_KEY?.trim()
    return [
      {
        name: 'custom',
        url: env.AI_BASE_URL.trim(),
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        model: env.AI_MODEL?.trim() || KEYLESS_PROVIDERS[0].model,
      },
    ]
  }
  return KEYLESS_PROVIDERS.map((provider) => ({ ...provider, headers: { 'content-type': 'application/json' } }))
}

export function assistantConfigured(env: Env): boolean {
  return providersFor(env).length > 0
}

type AssistantResult = { ok: true; answer: string } | { ok: false; status: number; error: string; message: string }

type AttemptResult =
  | { ok: true; answer: string }
  | { ok: false; busy: boolean; unreachable: boolean; fatal?: string }

function answerFrom(data: { choices?: { message?: { content?: string | { text?: string }[] } }[] }): string {
  const content = data.choices?.[0]?.message?.content
  return (typeof content === 'string' ? content : Array.isArray(content) ? content.map((part) => part.text ?? '').join('') : '').trim().slice(0, 6000)
}

async function askProvider(provider: Provider, messages: { role: 'system' | 'user' | 'assistant'; content: string }[]): Promise<AttemptResult> {
  let response: Response
  try {
    response = await fetch(provider.url, {
      method: 'POST',
      headers: provider.headers,
      body: JSON.stringify({ model: provider.model, messages, temperature: 0.3, max_tokens: 900 }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    })
  } catch (error) {
    console.error('assistant: request failed', provider.name, error)
    return { ok: false, busy: false, unreachable: true }
  }
  if (!response.ok) {
    console.error('assistant: provider error', provider.name, response.status, (await response.text()).slice(0, 300))
    if (response.status === 429 || response.status === 402 || response.status === 503) return { ok: false, busy: true, unreachable: false }
    if (response.status === 401 || response.status === 403) return { ok: false, busy: false, unreachable: false, fatal: 'auth' }
    return { ok: false, busy: false, unreachable: false }
  }
  try {
    const answer = answerFrom((await response.json()) as Parameters<typeof answerFrom>[0])
    if (!answer) return { ok: false, busy: false, unreachable: false }
    return { ok: true, answer }
  } catch {
    return { ok: false, busy: false, unreachable: false }
  }
}

export async function askAssistant(env: Env, messages: { role: 'system' | 'user' | 'assistant'; content: string }[]): Promise<AssistantResult> {
  const providers = providersFor(env)
  if (providers.length === 0) {
    return { ok: false, status: 503, error: 'assistant_not_configured', message: 'The AI assistant is not available right now. Try again later.' }
  }
  let busy = false
  let unreachable = false
  let failed = false
  for (const provider of providers) {
    const result = await askProvider(provider, messages)
    if (result.ok) return { ok: true, answer: result.answer }
    busy ||= result.busy
    unreachable ||= result.unreachable
    failed ||= !result.busy && !result.unreachable
    // If an explicit provider is configured (ModelArk or custom), report its
    // error directly instead of masking it with another service.
    if (providers.length === 1) break
  }
  if (busy) {
    return { ok: false, status: 503, error: 'assistant_busy', message: 'The AI assistant is busy right now. Try again in a few seconds.' }
  }
  if (failed) {
    return { ok: false, status: 502, error: 'assistant_failed', message: 'The AI service did not answer. Try again in a moment.' }
  }
  if (unreachable) {
    return { ok: false, status: 502, error: 'assistant_unreachable', message: 'The AI service did not answer. Check your connection and try again.' }
  }
  return { ok: false, status: 502, error: 'assistant_failed', message: 'The AI service did not answer. Try again in a moment.' }
}
