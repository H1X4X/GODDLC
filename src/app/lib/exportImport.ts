import { parseCards } from '../../shared/parseCards'
import type { Card, Deck } from '../../shared/types'

export type ExportDeck = { title: string; description?: string | null; hue?: number; cards: { term: string; definition: string }[] }

export function deckToExport(deck: Deck, cards: Card[]): ExportDeck {
  return {
    title: deck.title,
    description: deck.description,
    hue: deck.hue,
    cards: cards.map((card) => ({ term: card.term, definition: card.definition })),
  }
}

export function downloadText(filename: string, text: string, type = 'application/json') {
  const blob = new Blob([text], { type: `${type};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function safeFilename(name: string) {
  return (name.trim() || 'deck').replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'deck'
}

export function toCsv(cards: { term: string; definition: string }[]): string {
  const cell = (value: string) => `"${value.replace(/"/g, '""')}"`
  return ['term,definition', ...cards.map((card) => `${cell(card.term)},${cell(card.definition)}`)].join('\n')
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',' || ch === ';' || ch === '\t') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      if (row.some((v) => v.trim())) rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  row.push(cell)
  if (row.some((v) => v.trim())) rows.push(row)
  return rows
}

export function parseDeckText(filename: string, text: string): ExportDeck | null {
  const name = filename.replace(/\.[^.]+$/, '')
  const trimmed = text.trim()
  if (!trimmed) return null
  if (filename.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const data = JSON.parse(trimmed) as unknown
      const raw = Array.isArray(data) ? data[0] : (data as { deck?: unknown }).deck ?? data
      if (raw && typeof raw === 'object') {
        const obj = raw as { title?: unknown; description?: unknown; hue?: unknown; cards?: unknown }
        const cards = (Array.isArray(obj.cards) ? obj.cards : [])
          .map((item) => {
            const c = (item && typeof item === 'object' ? item : {}) as { term?: unknown; definition?: unknown }
            return { term: String(c.term ?? '').trim().slice(0, 600), definition: String(c.definition ?? '').trim().slice(0, 2000) }
          })
          .filter((c) => c.term && c.definition)
        if (cards.length > 0) {
          return {
            title: String(obj.title ?? name).trim().slice(0, 80) || name,
            description: typeof obj.description === 'string' ? obj.description.slice(0, 300) : null,
            hue: typeof obj.hue === 'number' ? obj.hue : undefined,
            cards,
          }
        }
      }
    } catch {
      /* fall through to CSV */
    }
  }
  const rows = parseCsvRows(trimmed)
  let start = 0
  if (rows[0] && /^(term|question|front)$/i.test(rows[0][0]?.trim() ?? '') && /^(definition|answer|back)/i.test(rows[0][1]?.trim() ?? '')) start = 1
  const cards = rows
    .slice(start)
    .map((row) => ({ term: (row[0] ?? '').trim().slice(0, 600), definition: (row[1] ?? '').trim().slice(0, 2000) }))
    .filter((c) => c.term && c.definition)
  if (cards.length > 0) return { title: name.trim().slice(0, 80) || 'Imported deck', description: null, cards }
  const lines = parseCards(trimmed)
  if (lines.length > 0) return { title: name.trim().slice(0, 80) || 'Imported deck', description: null, cards: lines }
  return null
}
