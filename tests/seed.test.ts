import { expect, test } from 'bun:test'
import { decks } from '../src/worker/seed'

test('every seeded deck has explanatory video cards with YouTube links', () => {
  for (const deck of decks) {
    const videos = deck.cards.filter(([term]) => term.startsWith('Vidéo'))
    expect(videos.length).toBeGreaterThanOrEqual(3)
    for (const [term, definition] of videos) {
      const match = definition.match(/https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}/)
      expect(match, `${deck.title} / ${term}`).not.toBeNull()
    }
  }
})
