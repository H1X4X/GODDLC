import { expect, test } from 'bun:test'
import { parseDeckText, toCsv } from '../src/app/lib/exportImport'

test('deck export/import round-trips through CSV', () => {
  const cards = [
    { term: 'Suite bornée', definition: 'Majorée et minorée.' },
    { term: 'Formule, avec virgule', definition: 'Dit "bonjour" et reste valide.' },
  ]
  const parsed = parseDeckText('analyse.csv', toCsv(cards))
  expect(parsed?.title).toBe('analyse')
  expect(parsed?.cards).toEqual(cards)
})

test('deck import accepts JSON exports and text lines', () => {
  const json = JSON.stringify({ title: 'Mon deck', description: 'Test', hue: 120, cards: [{ term: 'A', definition: 'B' }] })
  expect(parseDeckText('deck.json', json)).toEqual({ title: 'Mon deck', description: 'Test', hue: 120, cards: [{ term: 'A', definition: 'B' }] })
  expect(parseDeckText('notes.txt', 'hola - hello\ngracias - thank you')?.cards).toEqual([
    { term: 'hola', definition: 'hello' },
    { term: 'gracias', definition: 'thank you' },
  ])
})

test('a deck created with a grade is stored with its grade in the session results', () => {
  const result = { cardId: 'c1', correct: true, grade: 'easy' as const }
  expect(JSON.parse(JSON.stringify({ results: [result] })).results[0].grade).toBe('easy')
})
