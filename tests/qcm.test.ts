import { expect, test } from 'bun:test'
import { parseQcm } from '../src/shared/qcm'
import { QCM_SOURCES } from '../src/shared/qcmSources'
import { findExplainSource } from '../src/worker/mistakes'
import { decks } from '../src/worker/seed'

test('QCM cards parse into a question, four options and the right answer', () => {
  const term = "QCM — La dérivée de ln(1 + x²) est … — A) 1/(1+x²) | B) 2x/(1+x²) | C) 2x | D) 1/(2x)"
  const def = '2x/(1+x²) — Dérivée de g∘f avec g = ln et f(x) = 1+x². (réponse B)'
  const qcm = parseQcm(term, def)
  expect(qcm).not.toBeNull()
  expect(qcm!.question).toBe('La dérivée de ln(1 + x²) est …')
  expect(qcm!.options.map((o) => o.label)).toEqual(['A', 'B', 'C', 'D'])
  expect(qcm!.options[1].text).toBe('2x/(1+x²)')
  expect(qcm!.answer).toBe('B')
  expect(qcm!.correctText).toBe('2x/(1+x²)')
  expect(qcm!.explanation).toBe('2x/(1+x²) — Dérivée de g∘f avec g = ln et f(x) = 1+x².')
  expect(parseQcm('Suite majorée', 'Il existe M tel que u_n ≤ M.')).toBeNull()
})

test('every seeded QCM card parses and points to an existing explaining card', () => {
  const cardExists = new Set<string>()
  for (const deck of decks) for (const [term] of deck.cards) cardExists.add(`${deck.title}\u0000${term}`)
  let count = 0
  for (const deck of decks) {
    if (!deck.title.startsWith('QCM')) continue
    for (const [term, def] of deck.cards) {
      if (term.startsWith('Vidéo')) continue
      const qcm = parseQcm(term, def)
      expect(qcm).not.toBeNull()
      expect(qcm!.options.length).toBe(4)
      const source = QCM_SOURCES[qcm!.question]
      expect(source).toBeDefined()
      expect(cardExists.has(`${source.deck}\u0000${source.term}`)).toBe(true)
      count++
    }
  }
  expect(count).toBe(44)
})

test('keyword matching falls back to the best card and rejects weak matches', () => {
  const candidates = [
    { cardId: '1', deckId: 'd1', deckTitle: 'Nombres complexes', term: 'Module', definition: 'Pour z = a + ib, |z| = √(a² + b²).' },
    { cardId: '2', deckId: 'd1', deckTitle: 'Nombres complexes', term: 'Argument', definition: "Argument d'un complexe non nul : angle avec l'axe des réels." },
  ]
  const hit = findExplainSource('|z| vaut … pour z = a + ib avec le module', candidates)
  expect(hit?.term).toBe('Module')
  expect(findExplainSource('xyzabc', candidates)).toBeNull()
})
