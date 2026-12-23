import type { Context } from 'hono'

import type { AppContext } from './env'

/** Parse a JSON object body, returning null for malformed or non-object payloads. */
export async function readJsonObject<T extends object>(c: Context<AppContext>): Promise<T | null> {
  try {
    const value: unknown = await c.req.json()
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
    return value as T
  } catch {
    return null
  }
}
