// Finds the card that best explains a missed QCM question. The cards of the
// user's other decks (course sheets, TD, exam) are scored by keyword overlap
// with the question, the right answer and the explanation.

export type ExplainCandidate = {
  cardId: string
  term: string
  definition: string
  deckId: string
  deckTitle: string
}

export type ExplainHit = {
  deckId: string
  deckTitle: string
  cardId: string
  term: string
}

const STOP = new Set([
  'pour', 'dans', 'avec', 'tout', 'toute', 'toutes', 'tous', 'elle', 'elles', 'nous', 'vous', 'mais', 'donc', 'alors', 'cette',
  'cela', 'celui', 'celle', 'leur', 'leurs', 'plus', 'moins', 'très', 'bien', 'fait', 'faire', 'sont', 'être', 'avoir', 'aussi',
  'comme', 'quand', 'quoi', 'dont', 'lorsque', 'entre', 'sans', 'sous', 'vers', 'chez', 'deux', 'trois', 'autre', 'autres', 'même',
  'chaque', 'selon', 'depuis', 'avant', 'après', 'encore', 'seulement', 'toujours', 'jamais', 'parce', 'car', 'que', 'qui', 'est',
  'une', 'des', 'les', 'sur', 'par', 'ses', 'son', 'sa', 'nos', 'vos', 'aux', 'ces', 'cet', 'mon', 'ton', 'veut', 'dire', 'vaut',
  'donne', 'trouve', 'question', 'réponse', 'proposition', 'propositions', 'option', 'options', 'suite', 'fonction', 'nombre',
  'nombres', 'point', 'points', 'cours', 'alors', 'vecteur', 'vecteurs',
])

function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function keywords(text: string): string[] {
  return [...new Set(fold(text).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w)))]
}

/**
 * Best card that explains the question, or null when nothing matches well.
 * `query` is the question text plus the right answer and the explanation.
 */
export function findExplainSource(query: string, candidates: ExplainCandidate[]): ExplainHit | null {
  const words = keywords(query)
  if (words.length === 0) return null
  const foldedQuery = fold(query)
  let best: { score: number; candidate: ExplainCandidate } | null = null
  for (const candidate of candidates) {
    const termWords = new Set(keywords(candidate.term))
    const defWords = new Set(keywords(candidate.definition))
    const foldedTerm = fold(candidate.term)
    let score = 0
    for (const word of words) {
      if (termWords.has(word)) score += 4
      else if (defWords.has(word)) score += 1
    }
    // The card title appears word for word in the question or answer.
    if (foldedTerm.length >= 6 && foldedQuery.includes(foldedTerm)) score += 4
    // Course sheets explain better than exercises or exams.
    if (!/^(TD|Examen)\b/.test(candidate.deckTitle)) score *= 1.25
    if (score > 0 && (!best || score > best.score)) best = { score, candidate }
  }
  if (!best || best.score < 4.5) return null
  const { deckId, deckTitle, cardId, term } = best.candidate
  return { deckId, deckTitle, cardId, term }
}
