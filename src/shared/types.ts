// Types shared by the Worker (src/worker) and the app (src/app).

import type { QcmQuestion } from './qcm'

export const BRAND = 'Parcoeur'

export type StudyMode = 'flashcards' | 'learn' | 'match' | 'qcm' | 'fix' | 'review' | 'write'

export interface Deck {
  id: string
  title: string
  description: string | null
  hue: number
  cardCount: number
  mastered: number
  mastery: number
  dueCount: number
  lastStudiedAt: number | null
  createdAt: number
  updatedAt: number
}

export interface Card {
  id: string
  deckId: string
  term: string
  definition: string
  hasImage: boolean
  position: number
  progress: { correct: number; incorrect: number; streak: number; mastery: number; nextDue: number | null; lastSeen: number | null }
}

export interface Session {
  id: string
  deckId: string
  deckTitle?: string
  mode: StudyMode
  score: number
  total: number
  accuracy: number
  durationMs: number
  createdAt: number
}

export interface Me {
  user: { sub: string; name?: string; email?: string; picture?: string }
  streak: number
  seeded: boolean
  capabilities: { database: boolean; files: boolean; auth: 'freebuff' | 'development' }
}

export interface Stats {
  streak: number
  longestStreak: number
  sessions: number
  cardsMastered: number
  cardsTotal: number
  minutes: number
  days: { date: string; sessions: number; accuracy: number | null }[]
  recent: Session[]
  decks: { id: string; title: string; hue: number; mastery: number; cardCount: number }[]
}

export interface SessionResult {
  cardId: string
  correct: boolean
}

/** A card due for the daily review, with its deck title and hue. */
export interface ReviewCard extends Card {
  deckTitle: string
  deckHue: number
}

export interface ReviewData {
  /** Total cards due today across all decks. */
  dueCount: number
  decks: { id: string; title: string; hue: number; dueCount: number }[]
  /** Due cards grouped by deck (capped at 500). */
  cards: ReviewCard[]
}

/** A missed QCM question kept after a round, with the card that explains it. */
export interface Mistake {
  cardId: string
  /** The wrong option the student picked, written as "B) …". */
  chosen: string
  wrongCount: number
  updatedAt: number
  question: QcmQuestion
  source: { deckId: string; deckTitle: string; cardId: string; term: string } | null
}
