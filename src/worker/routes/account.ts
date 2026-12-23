import { Hono } from 'hono'

import { privateJson } from '../auth'
import { adoptLegacyWorkspace, mapSession, now, streakFrom } from '../db'
import type { AppContext } from '../env'
import { clearUser, seedUser } from '../seed'
import type { Me, Stats } from '../../shared/types'

export const account = new Hono<AppContext>()

const DAY = 86_400_000

function startOfUtcDay(t = now()): number {
  const d = new Date(t)
  d.setUTCHours(0, 0, 0, 0)
  return d.getTime()
}

async function sessionDays(db: D1Database, owner: string): Promise<Set<string>> {
  const rows = await db.prepare(`SELECT DISTINCT date(created_at / 1000, 'unixepoch') AS day FROM sessions WHERE owner_sub = ?`).bind(owner).all<{ day: string }>()
  return new Set(rows.results.map((r) => r.day))
}

account.get('/me', async (c) => {
  const user = c.get('user')
  const db = c.get('db')
  let row = await db.prepare(`SELECT seeded_at FROM users WHERE owner_sub = ?`).bind(user.sub).first<{ seeded_at: number | null }>()
  if (!row) {
    const adopted = await adoptLegacyWorkspace(db, user.sub)
    // INSERT OR IGNORE makes concurrent first visits safe: only the request
    // that actually created the workspace row seeds it.
    const inserted = await db.prepare(`INSERT OR IGNORE INTO users (owner_sub, seeded_at, created_at) VALUES (?, NULL, ?)`).bind(user.sub, now()).run()
    if (!adopted && inserted.meta.changes > 0) await seedUser(db, user.sub)
    row = await db.prepare(`SELECT seeded_at FROM users WHERE owner_sub = ?`).bind(user.sub).first<{ seeded_at: number | null }>()
  }
  const today = await db.prepare(`SELECT COALESCE(SUM(total), 0) AS n FROM sessions WHERE owner_sub = ? AND created_at >= ?`).bind(user.sub, startOfUtcDay()).first<{ n: number }>()
  const body: Me = {
    user: { sub: user.sub, name: user.name, email: user.email, picture: user.picture },
    streak: streakFrom(await sessionDays(db, user.sub)).current,
    seeded: Boolean(row?.seeded_at),
    todayCards: Number(today?.n ?? 0),
    capabilities: { database: true, files: Boolean(c.env.FILES) },
  }
  return privateJson(c, body)
})

account.get('/stats', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const since = now() - 84 * DAY
  const todayStart = startOfUtcDay()
  const [totals, mastered, cards, days, recent, decks, due] = await db.batch([
    db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(duration_ms), 0) AS ms FROM sessions WHERE owner_sub = ?`).bind(owner),
    db.prepare(`SELECT COUNT(*) AS n FROM card_progress p JOIN cards c ON c.id = p.card_id AND c.owner_sub = p.owner_sub WHERE p.owner_sub = ? AND p.mastery >= 80 AND c.term NOT LIKE 'Vidéo%'`).bind(owner),
    db.prepare(`SELECT COUNT(*) AS n FROM cards WHERE owner_sub = ? AND term NOT LIKE 'Vidéo%'`).bind(owner),
    db
      .prepare(
        `SELECT date(created_at / 1000, 'unixepoch') AS day, COUNT(*) AS n, SUM(score) AS s, SUM(total) AS t FROM sessions WHERE owner_sub = ? AND created_at >= ? GROUP BY day ORDER BY day`,
      )
      .bind(owner, since),
    db.prepare(`SELECT s.*, d.title AS deck_title FROM sessions s LEFT JOIN decks d ON d.id = s.deck_id WHERE s.owner_sub = ? ORDER BY s.created_at DESC LIMIT 12`).bind(owner),
    db
      .prepare(
        `SELECT d.id, d.title, d.hue,
          (SELECT COUNT(*) FROM cards c WHERE c.deck_id = d.id AND c.term NOT LIKE 'Vidéo%') AS card_count,
          (SELECT COALESCE(AVG(COALESCE(p.mastery, 0)), 0) FROM cards c LEFT JOIN card_progress p ON p.card_id = c.id WHERE c.deck_id = d.id AND c.term NOT LIKE 'Vidéo%') AS mastery
         FROM decks d WHERE d.owner_sub = ? ORDER BY mastery DESC`,
      )
      .bind(owner),
    db
      .prepare(
        `SELECT date(p.next_due / 1000, 'unixepoch') AS day, COUNT(*) AS n
         FROM card_progress p JOIN cards c ON c.id = p.card_id AND c.owner_sub = p.owner_sub
         WHERE p.owner_sub = ? AND c.term NOT LIKE 'Vidéo%' AND p.next_due IS NOT NULL AND p.next_due < ? GROUP BY day`,
      )
      .bind(owner, todayStart + 7 * DAY),
  ])

  const byDay = new Map((days.results as { day: string; n: number; s: number; t: number }[]).map((r) => [r.day, r]))
  const series: Stats['days'] = []
  const cursor = new Date()
  cursor.setUTCHours(0, 0, 0, 0)
  cursor.setUTCDate(cursor.getUTCDate() - 83)
  for (let i = 0; i < 84; i++) {
    const key = cursor.toISOString().slice(0, 10)
    const row = byDay.get(key)
    series.push({ date: key, sessions: Number(row?.n ?? 0), accuracy: row && Number(row.t) ? Math.round((Number(row.s) / Number(row.t)) * 100) : null })
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  const todayKey = new Date(todayStart).toISOString().slice(0, 10)
  const lastKey = new Date(todayStart + 6 * DAY).toISOString().slice(0, 10)
  const forecast = new Map<string, number>()
  for (const row of (due.results ?? []) as { day: string; n: number }[]) {
    const key = row.day < todayKey ? todayKey : row.day
    if (key > lastKey) continue
    forecast.set(key, (forecast.get(key) ?? 0) + Number(row.n ?? 0))
  }
  const dueForecast = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(todayStart + i * DAY).toISOString().slice(0, 10)
    return { day, count: forecast.get(day) ?? 0 }
  })
  const streak = streakFrom(await sessionDays(db, owner))
  const body: Stats = {
    streak: streak.current,
    longestStreak: streak.longest,
    sessions: Number((totals.results[0] as { n: number }).n),
    cardsMastered: Number((mastered.results[0] as { n: number }).n),
    cardsTotal: Number((cards.results[0] as { n: number }).n),
    minutes: Math.round(Number((totals.results[0] as { ms: number }).ms) / 60_000),
    todayCards: Number(byDay.get(todayKey)?.t ?? 0),
    days: series,
    dueForecast,
    recent: (recent.results as Record<string, unknown>[]).map(mapSession),
    decks: (decks.results as { id: string; title: string; hue: number; card_count: number; mastery: number }[]).map((d) => ({
      id: d.id,
      title: d.title,
      hue: Number(d.hue),
      cardCount: Number(d.card_count),
      mastery: Math.round(Number(d.mastery)),
    })),
  }
  return privateJson(c, body)
})

account.post('/account/reset', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  await clearUser(db, owner, c.env.FILES)
  await seedUser(db, owner)
  return privateJson(c, { ok: true })
})

account.delete('/account/data', async (c) => {
  await clearUser(c.get('db'), c.get('user').sub, c.env.FILES)
  return privateJson(c, { ok: true })
})

// Reset learning progress on every device while keeping decks, cards, notes
// and settings: mastery, due dates, sessions, streak, mistakes and watched
// video markers are cleared.
account.delete('/account/progress', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const t = now()
  const videoRows = await db
    .prepare(`SELECT key, value FROM user_state WHERE owner_sub = ? AND key LIKE 'video:%'`)
    .bind(owner)
    .all<{ key: string; value: string }>()
  const statements: D1PreparedStatement[] = [
    db.prepare(`DELETE FROM mistakes WHERE owner_sub = ?`).bind(owner),
    db.prepare(`DELETE FROM sessions WHERE owner_sub = ?`).bind(owner),
    db.prepare(`DELETE FROM card_progress WHERE owner_sub = ?`).bind(owner),
    db.prepare(`UPDATE decks SET last_studied_at = NULL WHERE owner_sub = ?`).bind(owner),
  ]
  for (const row of videoRows.results ?? []) {
    let parsed: { watched?: unknown; note?: unknown } = {}
    try {
      parsed = JSON.parse(row.value) as typeof parsed
    } catch {
      /* ignore malformed value */
    }
    statements.push(
      db
        .prepare(`UPDATE user_state SET value = ?, updated_at = ? WHERE owner_sub = ? AND key = ?`)
        .bind(JSON.stringify({ watched: false, note: typeof parsed.note === 'string' ? parsed.note : '' }), t, owner, row.key),
    )
  }
  await db.batch(statements)
  return privateJson(c, { ok: true })
})
