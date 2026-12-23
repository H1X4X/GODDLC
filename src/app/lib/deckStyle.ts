import { Atom, BookOpen, Boxes, Calculator, GraduationCap, ListChecks, NotebookPen, Orbit, PencilRuler, Shapes, Sigma, type LucideIcon } from 'lucide-react'

// Pick a cover icon from the deck title so decks are easier to recognise.
// Unknown titles fall back to a book icon.
export function deckIcon(title: string): LucideIcon {
  const t = title.toLowerCase()
  if (t.includes('examen')) return GraduationCap
  if (t.includes('exercice')) return NotebookPen
  if (t.includes('qcm')) return ListChecks
  if (t.includes('td')) return PencilRuler
  if (t.includes('suite') || t.includes('analyse')) return Sigma
  if (t.includes('complexe')) return Orbit
  if (t.includes('polyn') || t.includes('fraction')) return Shapes
  if (t.includes('euclidien') || t.includes('vecteur')) return Boxes
  if (t.includes('dériv') || t.includes('fonction')) return Calculator
  if (t.includes('physique') || t.includes('chimie')) return Atom
  return BookOpen
}

export const DECK_COLORS = [250, 210, 170, 145, 120, 35, 20, 340, 300, 275]
