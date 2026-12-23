import { Hono } from 'hono'

import { parseQcm, type QcmQuestion } from '../../shared/qcm'
import { QCM_SOURCES } from '../../shared/qcmSources'
import { privateJson } from '../auth'
import { readJsonObject } from '../body'
import { id, now } from '../db'
import type { AppContext } from '../env'
import { findExplainSource, type ExplainCandidate, type ExplainHit } from '../mistakes'

export const mistakes = new Hono<AppContext>()

type MistakeRow = { card_id: string; chosen: string | null; wrong_count: number; updated_at: number; term: string; definition: string }

// Saved wrong answers for one deck, each with the card that explains it.
mistakes.get('/:id/mistakes', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const deckId = c.req.param('id')
  const deck = await db.prepare(`SELECT id FROM decks WHERE owner_sub = ? AND id = ?`).bind(owner, deckId).first()
  if (!deck) return c.json({ error: 'Not found.' }, 404)
  const rows = await db
    .prepare(
      `SELECT m.card_id, m.chosen, m.wrong_count, m.updated_at, c.term, c.definition
       FROM mistakes m JOIN cards c ON c.id = m.card_id AND c.owner_sub = m.owner_sub
       WHERE m.owner_sub = ? AND m.deck_id = ? ORDER BY m.updated_at DESC`,
    )
    .bind(owner, deckId)
    .all<MistakeRow>()

  let candidates: ExplainCandidate[] | null = null
  const byName = new Map<string, ExplainHit>()
  const items: {
    cardId: string
    chosen: string
    wrongCount: number
    updatedAt: number
    question: QcmQuestion
    source: ExplainHit | null
  }[] = []

  for (const row of rows.results ?? []) {
    const question = parseQcm(row.term, row.definition)
    if (!question) continue
    if (!candidates) {
      // Other decks of this user: course sheets, TD and exams explain the QCM.
      const found = await db
        .prepare(
          `SELECT c.id AS card_id, c.term, c.definition, d.id AS deck_id, d.title AS deck_title
           FROM cards c JOIN decks d ON d.id = c.deck_id AND d.owner_sub = c.owner_sub
           WHERE c.owner_sub = ? AND c.deck_id != ? AND c.term NOT LIKE 'QCM %' AND c.term NOT LIKE 'Vidéo%' AND d.title NOT LIKE 'QCM %'
           ORDER BY c.created_at DESC LIMIT 2000`,
        )
        .bind(owner, deckId)
        .all<{ card_id: string; term: string; definition: string; deck_id: string; deck_title: string }>()
      candidates = (found.results ?? []).map((r) => ({ cardId: r.card_id, term: r.term, definition: r.definition, deckId: r.deck_id, deckTitle: r.deck_title }))
      for (const candidate of candidates) {
        byName.set(`${candidate.deckTitle}\u0000${candidate.term}`, { deckId: candidate.deckId, deckTitle: candidate.deckTitle, cardId: candidate.cardId, term: candidate.term })
      }
    }
    // Exact map for the starter QCM cards, keyword match for other QCM cards.
    const ref = QCM_SOURCES[question.question]
    let source: ExplainHit | null = ref ? (byName.get(`${ref.deck}\u0000${ref.term}`) ?? null) : null
    if (!source) source = findExplainSource(`${question.question} ${question.correctText} ${question.explanation}`, candidates)
    items.push({
      cardId: row.card_id,
      chosen: row.chosen ?? '',
      wrongCount: Number(row.wrong_count ?? 1),
      updatedAt: Number(row.updated_at),
      question,
      source,
    })
  }
  return privateJson(c, { items })
})

// Save a round's results: wrong answers are kept (or updated), right answers
// clear an earlier mistake for that card.
mistakes.post('/:id/mistakes', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const deckId = c.req.param('id')
  const input = await readJsonObject<{ results?: { cardId?: string; correct?: boolean; chosen?: string }[] }>(c)
  if (!input) return c.json({ error: 'Invalid JSON body.' }, 400)
  const deck = await db.prepare(`SELECT id FROM decks WHERE owner_sub = ? AND id = ?`).bind(owner, deckId).first()
  if (!deck) return c.json({ error: 'Not found.' }, 404)
  const results = (Array.isArray(input.results) ? input.results : [])
    .filter((r) => typeof r?.cardId === 'string' && typeof r?.correct === 'boolean')
    .slice(0, 200)
  if (results.length === 0) return c.json({ error: 'Nothing to save.' }, 400)
  const owned = await db.prepare(`SELECT id FROM cards WHERE owner_sub = ? AND deck_id = ?`).bind(owner, deckId).all<{ id: string }>()
  const valid = new Set((owned.results ?? []).map((r) => r.id))
  const t = now()
  const statements: D1PreparedStatement[] = []
  let kept = 0
  let cleared = 0
  for (const result of results) {
    if (!valid.has(result.cardId!)) continue
    if (result.correct) {
      statements.push(db.prepare(`DELETE FROM mistakes WHERE owner_sub = ? AND card_id = ?`).bind(owner, result.cardId))
      cleared++
    } else {
      const chosen = (result.chosen ?? '').trim().slice(0, 300)
      statements.push(
        db
          .prepare(
            `INSERT INTO mistakes (id, owner_sub, deck_id, card_id, chosen, wrong_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)
             ON CONFLICT(owner_sub, card_id) DO UPDATE SET chosen = excluded.chosen, wrong_count = mistakes.wrong_count + 1, deck_id = excluded.deck_id, updated_at = excluded.updated_at`,
          )
          .bind(id(), owner, deckId, result.cardId, chosen || null, t, t),
      )
      kept++
    }
  }
  for (let i = 0; i < statements.length; i += 40) await db.batch(statements.slice(i, i + 40))
  return privateJson(c, { kept, cleared })
})
