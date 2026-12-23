import { Hono } from 'hono'

import { privateJson } from '../auth'
import type { AppContext } from '../env'
import type { SearchResults } from '../../shared/types'

export const search = new Hono<AppContext>()

// Global search over all decks and cards (including video cards).
search.get('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const query = (c.req.query('q') ?? '').trim().slice(0, 100)
  if (!query) return privateJson(c, { decks: [], cards: [] } satisfies SearchResults)
  const escaped = query.replace(/[\\%_]/g, (ch) => `\\${ch}`)
  const like = `%${escaped}%`

  const [decks, cards] = await db.batch([
    db
      .prepare(
        `SELECT d.id, d.title, d.description, d.hue,
          (SELECT COUNT(*) FROM cards c WHERE c.deck_id = d.id AND c.owner_sub = d.owner_sub) AS card_count
         FROM decks d
         WHERE d.owner_sub = ? AND (d.title LIKE ? ESCAPE '\\' OR COALESCE(d.description, '') LIKE ? ESCAPE '\\')
         ORDER BY d.updated_at DESC LIMIT 20`,
      )
      .bind(owner, like, like),
    db
      .prepare(
        `SELECT c.id, c.deck_id, d.title AS deck_title, d.hue AS deck_hue, c.term, c.definition
         FROM cards c JOIN decks d ON d.id = c.deck_id AND d.owner_sub = c.owner_sub
         WHERE c.owner_sub = ? AND (c.term LIKE ? ESCAPE '\\' OR c.definition LIKE ? ESCAPE '\\')
         ORDER BY d.title ASC, c.position ASC LIMIT 60`,
      )
      .bind(owner, like, like),
  ])

  const body: SearchResults = {
    decks: ((decks.results ?? []) as { id: string; title: string; description: string | null; hue: number; card_count: number }[]).map((d) => ({
      id: d.id,
      title: d.title,
      description: d.description,
      hue: Number(d.hue ?? 250),
      cardCount: Number(d.card_count ?? 0),
    })),
    cards: ((cards.results ?? []) as { id: string; deck_id: string; deck_title: string; deck_hue: number; term: string; definition: string }[]).map((c) => ({
      id: c.id,
      deckId: c.deck_id,
      deckTitle: c.deck_title,
      deckHue: Number(c.deck_hue ?? 250),
      term: c.term,
      definition: c.definition,
    })),
  }
  return privateJson(c, body)
})
