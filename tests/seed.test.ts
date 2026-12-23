import { expect, test } from 'bun:test'
import { parseVideoCard } from '../src/shared/video'
import { decks } from '../src/worker/seed'

test('every seeded deck has explanatory video cards with YouTube previews', () => {
  for (const deck of decks) {
    const videos = deck.cards.filter(([term]) => term.startsWith('Vidéo'))
    expect(videos.length).toBeGreaterThanOrEqual(3)
    for (const [term, definition] of videos) {
      const video = parseVideoCard({ term, definition })
      expect(video, `${deck.title} / ${term}`).not.toBeNull()
      expect(video!.title).toBe(term.replace(/^Vidéo\s*—\s*/, ''))
      expect(video!.url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/)
      expect(video!.thumbnail).toBe(`https://i.ytimg.com/vi/${video!.id}/hqdefault.jpg`)
      expect(video!.description).not.toContain('http')
    }
  }
})

test('non-video cards and broken video cards are ignored', () => {
  expect(parseVideoCard({ term: 'Suite majorée', definition: 'Il existe M tel que u_n ≤ M.' })).toBeNull()
  expect(parseVideoCard({ term: 'Vidéo — broken', definition: 'No link here' })).toBeNull()
})
