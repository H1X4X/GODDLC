import { Hono } from 'hono'

import { privateJson } from '../auth'
import { readJsonObject } from '../body'
import { now } from '../db'
import type { AppContext } from '../env'

export const state = new Hono<AppContext>()

type VideoValue = { watched: boolean; note: string }
type StateBody = {
  theme?: 'light' | 'dark' | 'system'
  lang?: 'en' | 'fr' | 'ar'
  dailyGoal?: number
  videos?: Record<string, VideoValue>
}

// All small preferences / video notes shared by every device of the workspace.
state.get('/state', async (c) => {
  const rows = await c.get('db').prepare(`SELECT key, value FROM user_state WHERE owner_sub = ?`).bind(c.get('user').sub).all<{ key: string; value: string }>()
  const body: StateBody = { videos: {} }
  for (const row of rows.results ?? []) {
    let value: unknown
    try {
      value = JSON.parse(row.value)
    } catch {
      value = row.value
    }
    if (row.key === 'theme' && (value === 'light' || value === 'dark' || value === 'system')) body.theme = value
    else if (row.key === 'lang' && (value === 'en' || value === 'fr' || value === 'ar')) body.lang = value
    else if (row.key === 'dailyGoal' && typeof value === 'number' && Number.isFinite(value)) body.dailyGoal = Math.min(500, Math.max(5, Math.round(value)))
    else if (row.key.startsWith('video:') && value && typeof value === 'object') {
      const v = value as Partial<VideoValue>
      body.videos![row.key.slice('video:'.length)] = { watched: Boolean(v.watched), note: typeof v.note === 'string' ? v.note.slice(0, 2000) : '' }
    }
  }
  return privateJson(c, body)
})

state.put('/state', async (c) => {
  const input = await readJsonObject<{
    theme?: unknown
    lang?: unknown
    dailyGoal?: unknown
    video?: { cardId?: unknown; watched?: unknown; note?: unknown }
  }>(c)
  if (!input) return c.json({ error: 'Invalid JSON body.' }, 400)
  const updates: [string, string][] = []
  if (input.theme === 'light' || input.theme === 'dark' || input.theme === 'system') updates.push(['theme', JSON.stringify(input.theme)])
  if (input.lang === 'en' || input.lang === 'fr' || input.lang === 'ar') updates.push(['lang', JSON.stringify(input.lang)])
  if (typeof input.dailyGoal === 'number' && Number.isFinite(input.dailyGoal)) {
    updates.push(['dailyGoal', JSON.stringify(Math.min(500, Math.max(5, Math.round(input.dailyGoal))))])
  }
  if (input.video && typeof input.video === 'object') {
    const cardId = typeof input.video.cardId === 'string' ? input.video.cardId.trim().slice(0, 100) : ''
    if (cardId) {
      const value: VideoValue = {
        watched: Boolean(input.video.watched),
        note: typeof input.video.note === 'string' ? input.video.note.slice(0, 2000) : '',
      }
      updates.push([`video:${cardId}`, JSON.stringify(value)])
    }
  }
  if (updates.length === 0) return c.json({ error: 'Nothing to save.' }, 400)
  const owner = c.get('user').sub
  const t = now()
  const db = c.get('db')
  await db.batch(
    updates.map(([key, value]) =>
      db
        .prepare(
          `INSERT INTO user_state (owner_sub, key, value, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(owner_sub, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        )
        .bind(owner, key, value, t),
    ),
  )
  return privateJson(c, { ok: true })
})
