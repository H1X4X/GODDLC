export const MAX_BULK_CARDS = 500

/**
 * Parse pasted card lines: "term - definition", "term: definition",
 * "term:definition" or tab-separated. Returns every valid line; callers cap
 * the list at MAX_BULK_CARDS and tell the user when lines are skipped.
 */
export function parseCards(text: string): { term: string; definition: string }[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = /^(.+?)(?:\s*:\s*|\s+[-–—]\s+|\s*\t\s*)(.+)$/.exec(line)
      return match ? { term: match[1].trim(), definition: match[2].trim() } : { term: line, definition: '' }
    })
    .filter((c) => c.term && c.definition)
}
