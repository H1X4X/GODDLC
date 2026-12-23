import { Hono } from 'hono'

import { privateJson } from '../auth'
import { mapCard, now } from '../db'
import type { AppContext } from '../env'
import type { ReviewData, ReviewCard } from '../../shared/types'

export const review = new Hono<AppContext>()

// Due cards across all decks of the shared workspace. A card is due when it
// has no progress yet (new card) or its next due date is now or in the past.
// Cards come grouped by deck so a daily review flows from one deck to the next.
review.get('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const t = now()
  const [cards, decks] = await db.batch([
    db
      .prepare(
        `SELECT c.*, d.title AS deck_title, d.hue AS deck_hue, p.correct, p.incorrect, p.streak, p.mastery, p.next_due, p.last_seen
         FROM cards c JOIN decks d ON d.id = c.deck_id AND d.owner_sub = c.owner_sub
         LEFT JOIN card_progress p ON p.card_id = c.id
         WHERE c.owner_sub = ? AND c.term NOT LIKE 'Vidéo%' AND (p.next_due IS NULL OR p.next_due <= ?)
         ORDER BY COALESCE(d.last_studied_at, d.updated_at) DESC, COALESCE(p.mastery, 0) ASC, c.position ASC`,
      )
      .bind(owner, t),
    db
      .prepare(
        `SELECT d.id, d.title, d.hue, COUNT(*) AS due
         FROM cards c JOIN decks d ON d.id = c.deck_id AND d.owner_sub = c.owner_sub
         LEFT JOIN card_progress p ON p.card_id = c.id
         WHERE c.owner_sub = ? AND c.term NOT LIKE 'Vidéo%' AND (p.next_due IS NULL OR p.next_due <= ?)
         GROUP BY d.id ORDER BY due DESC, d.title ASC`,
      )
      .bind(owner, t),
  ])
  const deckRows = (decks.results ?? []) as { id: string; title: string; hue: number; due: number }[]
  const body: ReviewData = {
    dueCount: deckRows.reduce((n, d) => n + Number(d.due), 0),
    decks: deckRows.map((d) => ({ id: d.id, title: d.title, hue: Number(d.hue ?? 250), dueCount: Number(d.due) })),
    cards: ((cards.results ?? []) as Record<string, unknown>[]).map((r) => ({ ...mapCard(r), deckTitle: String(r.deck_title ?? ''), deckHue: Number(r.deck_hue ?? 250) }) as ReviewCard),
  }
  return privateJson(c, body)
})
