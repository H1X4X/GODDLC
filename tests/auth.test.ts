import { expect, test } from 'bun:test'
import { Hono } from 'hono'
import { PUBLIC_USER, isSameOriginRequest, requireUser } from '../src/worker/auth'
import type { AppContext, Env } from '../src/worker/env'

test('API routes are open as one shared workspace without sign-in', async () => {
  const app = new Hono<AppContext>()
  app.use('*', requireUser)
  app.all('*', (c) => c.json({ user: c.get('user').sub }))
  const response = await app.request('https://app.example.test/private', {}, {} as Env)
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ user: PUBLIC_USER.sub })
  expect(response.headers.get('Cache-Control')).toBe('private, no-store')
})

test('mutations only accept same-origin requests', async () => {
  const app = new Hono<AppContext>()
  app.use('*', requireUser)
  app.all('*', (c) => c.json({ user: c.get('user').sub }))
  for (const origin of ['https://foreign.example', '', 'null']) {
    const response = await app.request(
      'http://localhost:5173/private',
      { method: 'POST', headers: origin ? { Origin: origin } : {} },
      {} as Env,
    )
    expect(response.status).toBe(403)
  }
  const own = await app.request(
    'http://localhost:5173/private',
    { method: 'POST', headers: { Origin: 'http://localhost:5173' } },
    {} as Env,
  )
  expect(own.status).toBe(200)
  // Browsers may omit Origin (or send null with no-referrer) but set Sec-Fetch-Site.
  const fetchSite = await app.request(
    'http://localhost:5173/private',
    { method: 'DELETE', headers: { 'Sec-Fetch-Site': 'same-origin' } },
    {} as Env,
  )
  expect(fetchSite.status).toBe(200)
})

test('isSameOriginRequest compares the origin header and falls back to Sec-Fetch-Site', () => {
  const origin = 'https://app.example.test'
  expect(isSameOriginRequest(new Request(origin, { headers: { Origin: origin } }), origin)).toBe(true)
  expect(isSameOriginRequest(new Request(origin, { headers: { Origin: 'https://other.example' } }), origin)).toBe(false)
  expect(isSameOriginRequest(new Request(origin, { headers: { 'Sec-Fetch-Site': 'same-origin' } }), origin)).toBe(true)
  expect(isSameOriginRequest(new Request(origin, { headers: { 'Sec-Fetch-Site': 'cross-site' } }), origin)).toBe(false)
  expect(isSameOriginRequest(new Request(origin), origin)).toBe(false)
})
