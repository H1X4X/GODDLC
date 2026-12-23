// QCM cards are written as plain cards so they can be edited like any other:
//   term:       "QCM — <question> — A) … | B) … | C) … | D) …"
//   definition: "<correct answer> — <explanation> (réponse B)"
// parseQcm reads that format. It returns null for any other card.

export type QcmOption = { label: string; text: string }

export type QcmQuestion = {
  question: string
  options: QcmOption[]
  /** Label of the correct option: A, B, C or D. */
  answer: string
  correctText: string
  /** Definition without the "(réponse X)" marker. */
  explanation: string
}

export function parseQcm(term: string, definition: string): QcmQuestion | null {
  if (!term.startsWith('QCM — ')) return null
  const head = /^QCM — ([\s\S]*?) — A\)\s*([\s\S]*)$/.exec(term.trim())
  if (!head) return null
  const parts = (`A) ${head[2]}`).split(/\s*\|\s*(?=[A-D]\)\s)/)
  if (parts.length !== 4) return null
  const options: QcmOption[] = []
  for (const part of parts) {
    const option = /^([A-D])\)\s*([\s\S]*)$/.exec(part.trim())
    if (!option || !option[2].trim()) return null
    options.push({ label: option[1], text: option[2].trim() })
  }
  const marker = /\(réponse\s+([A-D])\)\s*$/i.exec(definition.trim())
  if (!marker) return null
  const answer = marker[1].toUpperCase()
  const correct = options.find((option) => option.label === answer)
  if (!correct) return null
  return {
    question: head[1].trim(),
    options,
    answer,
    correctText: correct.text,
    explanation: definition.trim().replace(/\s*\(réponse\s+[A-D]\)\s*$/i, '').trim(),
  }
}
