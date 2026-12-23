import { Hono } from 'hono'

import { requireUser } from './auth'
import { requireDb } from './db'
import type { AppContext, Env } from './env'
import { account } from './routes/account'
import { assistant } from './routes/assistant'
import { decks } from './routes/decks'
import { mistakes } from './routes/mistakes'
import { review } from './routes/review'
import { search } from './routes/search'
import { state } from './routes/state'

const app = new Hono<AppContext>()

app.get('/api/health', (c) => c.json({ ok: true }))

const api = new Hono<AppContext>()
api.use('*', requireUser, requireDb)
api.route('/', account)
api.route('/decks', decks)
api.route('/decks', assistant)
api.route('/decks', mistakes)
api.route('/review', review)
api.route('/search', search)
api.route('/', state)
app.route('/api', api)

app.onError((error, c) => {
  console.error(error)
  return c.json({ error: 'Something went wrong.' }, 500)
})
app.notFound((c) => (c.req.path.startsWith('/api/') ? c.json({ error: 'Not found.' }, 404) : c.env.ASSETS.fetch(c.req.raw)))

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response> {
    return app.fetch(request, env, ctx)
  },
}
