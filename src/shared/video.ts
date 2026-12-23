// Video cards are regular cards whose term starts with "Vidéo —" and whose
// definition holds a YouTube URL. The deck page shows them first as preview
// cards; these helpers pull the video id, clean title/description and thumbnail
// out of the stored card text.

export type VideoInfo = {
  id: string
  url: string
  thumbnail: string
  title: string
  description: string
}

const VIDEO_PREFIX = /^\s*Vid[ée]o\s*[—–-]\s*/i
const YOUTUBE_URL = /https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?(?:[^\s]*&)?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/i

/** Remove video reference cards before building any study mode or review. */
export function withoutVideoCards<T extends { term: string; definition: string }>(cards: T[]): T[] {
  return cards.filter((card) => parseVideoCard(card) === null)
}

export function parseVideoCard(card: { term: string; definition: string }): VideoInfo | null {
  if (!VIDEO_PREFIX.test(card.term)) return null
  const match = YOUTUBE_URL.exec(card.definition)
  if (!match) return null
  const id = match[1]
  const title = card.term.replace(VIDEO_PREFIX, '').trim() || 'Video'
  const description = card.definition
    .replace(match[0], '')
    .replace(/[\s:–—-]+$/, '')
    .trim()
  return {
    id,
    url: `https://www.youtube.com/watch?v=${id}`,
    thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    title,
    description,
  }
}
