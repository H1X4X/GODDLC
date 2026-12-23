// D1-backed rate limiter for expensive endpoints (the AI assistant). The
// counter lives in the shared database, so it throttles across Worker
// isolates instead of only within one isolate's memory.
const WINDOW_MS = 60_000
const DEFAULT_LIMIT = 12

export async function checkRateLimit(
  db: D1Database,
  key: string,
  limit = DEFAULT_LIMIT,
  windowMs = WINDOW_MS,
): Promise<{ ok: boolean; retryAfter: number }> {
  const t = Date.now()
  const cutoff = t - windowMs
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN rate_limits.window_start <= ? THEN 1 ELSE rate_limits.count + 1 END,
         window_start = CASE WHEN rate_limits.window_start <= ? THEN ? ELSE rate_limits.window_start END
       RETURNING window_start, count`,
    )
    .bind(key, t, cutoff, cutoff, t)
    .first<{ window_start: number; count: number }>()
  // Occasionally drop expired counters so the table stays small.
  if (Math.random() < 0.02) {
    await db
      .prepare(`DELETE FROM rate_limits WHERE window_start <= ?`)
      .bind(cutoff)
      .run()
      .catch(() => {})
  }
  if (!row) return { ok: true, retryAfter: 0 }
  if (Number(row.count) > limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((Number(row.window_start) + windowMs - t) / 1000)) }
  }
  return { ok: true, retryAfter: 0 }
}
