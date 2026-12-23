import type { Context, MiddlewareHandler } from 'hono'

import type { AppContext, User } from './env'

// No sign-in: the site is one shared workspace. Records are still scoped by
// owner_sub so the schema stays ready if accounts are ever added back.
export const PUBLIC_USER: User = { sub: 'public' }

/** Same-origin check for state-changing requests (Origin, or Sec-Fetch-Site when absent). */
export function isSameOriginRequest(request: Request, origin: string): boolean {
  const header = request.headers.get('origin')
  if (header && header !== 'null') return header === origin
  return request.headers.get('sec-fetch-site') === 'same-origin'
}

export const requireUser: MiddlewareHandler<AppContext> = async (c, next) => {
  c.header('Cache-Control', 'private, no-store')
  const request = c.req.raw
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const origin = new URL(request.url).origin
    if (!isSameOriginRequest(request, origin)) {
      return c.json({ error: 'Cross-origin request refused.' }, 403)
    }
  }
  c.set('user', PUBLIC_USER)
  await next()
}

export function privateJson<T>(c: Context<AppContext>, body: T, status = 200) {
  c.header('Cache-Control', 'private, no-store')
  return c.json(body as never, status as never)
}
