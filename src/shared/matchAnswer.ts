// Compares a typed answer with the card definition for the "Write the answer"
// mode. Case, accents, punctuation and spacing are ignored for an exact match;
// small typos get a "close" verdict so the student can still accept it.

export type MatchVerdict = 'match' | 'close' | 'miss'

export function normalizeAnswer(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘`´]/g, "'")
    .replace(/[−–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Letters and digits only: "1 / 2" and "1/2" look the same. */
function canonical(text: string): string {
  return normalizeAnswer(text).replace(/[^a-z0-9]+/g, '')
}

function bigrams(text: string): Map<string, number> {
  const out = new Map<string, number>()
  for (let i = 0; i < text.length - 1; i++) {
    const pair = text.slice(i, i + 2)
    out.set(pair, (out.get(pair) ?? 0) + 1)
  }
  return out
}

function dice(a: Map<string, number>, b: Map<string, number>): number {
  let total = 0
  let shared = 0
  for (const n of a.values()) total += n
  for (const n of b.values()) total += n
  if (total === 0) return 0
  for (const [key, n] of a) shared += Math.min(n, b.get(key) ?? 0)
  return (2 * shared) / total
}

function words(text: string): Map<string, number> {
  const out = new Map<string, number>()
  for (const word of normalizeAnswer(text).split(' ')) if (word) out.set(word, (out.get(word) ?? 0) + 1)
  return out
}

export function compareAnswer(typed: string, expected: string): { verdict: MatchVerdict; similarity: number } {
  const a = normalizeAnswer(typed)
  const b = normalizeAnswer(expected)
  if (!a || !b) return { verdict: 'miss', similarity: 0 }
  if (canonical(a) === canonical(b)) return { verdict: 'match', similarity: 1 }
  // Word overlap for sentences, character pairs for short answers and typos.
  const similarity = Math.max(dice(words(a), words(b)), dice(bigrams(canonical(a)), bigrams(canonical(b))))
  return { verdict: similarity >= 0.78 ? 'close' : 'miss', similarity }
}
