// References from the course and TD PDFs to the starter decks. Each reference
// points at a real page of a PDF bundled in /public/sources, with a rendered
// page preview in /public/sources/pages/<doc>-p<page>.jpg.

export type SourceDocId = 'analyse' | 'complexes' | 'polynomes' | 'euclidien' | 'td-algebre' | 'td-analyse' | 'examen'

export type SourceDoc = {
  id: SourceDocId
  title: string
  short: string
  file: string
  pages: number
  kind: 'course' | 'td' | 'exam'
}

export type SourceRef = {
  doc: SourceDocId
  page: number
  label: string
}

export type DeckSources = {
  course: SourceRef[]
  exercises: SourceRef[]
}

export const SOURCE_DOCS: Record<SourceDocId, SourceDoc> = {
  analyse: {
    id: 'analyse',
    title: "Cours d'Analyse S1 (2026-2027)",
    short: 'Cours Analyse S1',
    file: '/sources/cours-analyse-s1.pdf',
    pages: 64,
    kind: 'course',
  },
  complexes: {
    id: 'complexes',
    title: 'Chapitre 1 — Nombres complexes',
    short: 'Cours Nombres complexes',
    file: '/sources/nombres-complexes.pdf',
    pages: 30,
    kind: 'course',
  },
  polynomes: {
    id: 'polynomes',
    title: 'Chapitres 2-3 — Polynômes et fractions rationnelles',
    short: 'Cours Polynômes & fractions',
    file: '/sources/polynomes-fractions.pdf',
    pages: 23,
    kind: 'course',
  },
  euclidien: {
    id: 'euclidien',
    title: "L'espace euclidien R^n (2025-2026)",
    short: 'Cours Espace euclidien',
    file: '/sources/espace-euclidien.pdf',
    pages: 14,
    kind: 'course',
  },
  'td-algebre': {
    id: 'td-algebre',
    title: 'Algèbre — Séries de TD (S1, S2, Espace euclidien)',
    short: 'TD Algèbre',
    file: '/sources/td-algebre.pdf',
    pages: 8,
    kind: 'td',
  },
  'td-analyse': {
    id: 'td-analyse',
    title: "TD d'Analyse — recueil d'exercices",
    short: 'TD Analyse',
    file: '/sources/td-analyse.pdf',
    pages: 6,
    kind: 'td',
  },
  examen: {
    id: 'examen',
    title: "Examen d'Analyse 1 — session provisoire 2026-2027",
    short: 'Examen Analyse 1',
    file: '/sources/examen-analyse-1.pdf',
    pages: 1,
    kind: 'exam',
  },
}

export const SOURCE_DOC_ORDER: SourceDocId[] = ['analyse', 'complexes', 'polynomes', 'euclidien', 'td-algebre', 'td-analyse', 'examen']

const r = (doc: SourceDocId, page: number, label: string): SourceRef => ({ doc, page, label })

const DECK_SOURCES: Record<string, DeckSources> = {
  'Analyse S1 — Suites numériques': {
    course: [
      r('analyse', 5, 'Chapitre 1 — Suites numériques (début du cours)'),
      r('analyse', 11, 'Opérations sur les limites de suites'),
      r('analyse', 12, 'Théorème des gendarmes et encadrement'),
      r('analyse', 14, 'Suites récurrentes u_{n+1} = f(u_n)'),
      r('analyse', 16, 'Critère de convergence pour une suite récurrente'),
      r('analyse', 17, 'Exemple de suite récurrente rédigé'),
    ],
    exercises: [r('td-analyse', 1, "TD Analyse — feuille d'exercices"), r('td-analyse', 2, 'TD Analyse — suite des exercices')],
  },
  'Analyse S1 — Fonctions et dérivées': {
    course: [
      r('analyse', 18, 'Chapitre 2 — Fonctions réelles'),
      r('analyse', 21, 'Limites d’une fonction'),
      r('analyse', 26, 'Continuité et caractérisation séquentielle'),
      r('analyse', 29, 'Théorème des valeurs intermédiaires'),
      r('analyse', 30, 'Applications injectives, bijections et réciproque'),
      r('analyse', 38, 'Point critique et extremum local'),
      r('analyse', 40, 'Sens de variation et dérivée'),
    ],
    exercises: [r('td-analyse', 3, 'TD Analyse — exercices')],
  },
  'Analyse S1 — Développements limités': {
    course: [
      r('analyse', 43, 'Chapitre 3 — Développements limités'),
      r('analyse', 45, 'Formule de Taylor–Lagrange'),
      r('analyse', 46, 'Exemple d’approximation de sin(0,01)'),
      r('analyse', 50, 'Développements limités usuels'),
      r('analyse', 51, 'Produit de développements limités'),
      r('analyse', 52, 'Composition et quotient de DL'),
    ],
    exercises: [r('td-analyse', 4, 'TD Analyse — exercices')],
  },
  'Analyse S1 — Courbes paramétrées': {
    course: [
      r('analyse', 54, 'Chapitre 4 — Courbes paramétrées'),
      r('analyse', 57, 'Asymptotes horizontale, verticale et oblique'),
      r('analyse', 59, 'Points singuliers et rebroussement'),
      r('analyse', 60, 'Exemple d’étude complète d’une courbe'),
    ],
    exercises: [r('td-analyse', 5, 'TD Analyse — exercices')],
  },
  'Nombres complexes': {
    course: [
      r('complexes', 1, 'Chapitre 1 — Nombres complexes (introduction)'),
      r('complexes', 3, 'Affixe d’un point et d’un vecteur'),
      r('complexes', 8, 'Argument d’un nombre complexe'),
      r('complexes', 11, 'Formes trigonométrique et exponentielle'),
      r('complexes', 12, 'Formules de Moivre et d’Euler'),
      r('complexes', 14, 'Équations du second degré dans C'),
      r('complexes', 16, 'Nombres complexes et géométrie'),
      r('complexes', 17, 'Transformations du plan'),
      r('complexes', 21, 'Similitudes directes et indirectes'),
    ],
    exercises: [r('td-algebre', 1, 'Série 1 — Nombres complexes')],
  },
  'Polynômes et fractions rationnelles': {
    course: [
      r('polynomes', 1, 'Chapitres 2-3 — Définitions et opérations'),
      r('polynomes', 4, 'Division euclidienne des polynômes'),
      r('polynomes', 6, 'PGCD et identité de Bézout'),
      r('polynomes', 9, 'Polynômes irréductibles et factorisation'),
      r('polynomes', 12, 'Fractions rationnelles'),
      r('polynomes', 15, 'Éléments simples dans C(X)'),
      r('polynomes', 18, 'Éléments simples dans R(X)'),
    ],
    exercises: [r('td-algebre', 4, 'Série 2 — Polynômes et fractions')],
  },
  'Espace euclidien R^n': {
    course: [
      r('euclidien', 1, "L'espace vectoriel R^n"),
      r('euclidien', 3, 'Familles libres et bases de R^n'),
      r('euclidien', 7, 'Produit scalaire, norme et distance'),
      r('euclidien', 9, 'Inégalité de Cauchy-Schwarz'),
      r('euclidien', 10, 'Familles orthogonales et orthonormales'),
      r('euclidien', 12, 'Orthogonalisation de Gram-Schmidt'),
      r('euclidien', 14, 'Exemple complet de Gram-Schmidt'),
    ],
    exercises: [r('td-algebre', 7, 'Série 1 — Espace euclidien')],
  },
  'TD Algèbre — Nombres complexes (Série 1)': {
    course: [r('complexes', 16, 'Rappel — Nombres complexes et géométrie'), r('complexes', 21, 'Rappel — Similitudes')],
    exercises: [
      r('td-algebre', 1, 'Série 1 — Exercice 1 : modules et arguments'),
      r('td-algebre', 2, 'Série 1 — Exercices 4 à 7 : géométrie et similitudes'),
      r('td-algebre', 3, 'Série 1 — suite scannée'),
    ],
  },
  'TD Algèbre — Polynômes et fractions (Série 2)': {
    course: [r('polynomes', 4, 'Rappel — Division euclidienne'), r('polynomes', 6, 'Rappel — PGCD et Bézout'), r('polynomes', 15, 'Rappel — Décomposition en éléments simples')],
    exercises: [
      r('td-algebre', 4, 'Série 2 — Exercice 1 : degrés et racines'),
      r('td-algebre', 5, 'Série 2 — Exercices 5 et 6'),
      r('td-algebre', 6, 'Série 2 — suite scannée'),
    ],
  },
  'TD Algèbre — Espace euclidien (Série 1)': {
    course: [r('euclidien', 10, 'Rappel — Familles orthogonales'), r('euclidien', 12, 'Rappel — Gram-Schmidt')],
    exercises: [r('td-algebre', 7, 'Série 1 — Exercice 1 : familles libres et bases'), r('td-algebre', 8, 'Série 1 — Exercices 4 à 7 : produit scalaire')],
  },
  'QCM Analyse S1': {
    course: [
      r('analyse', 5, 'Réviser les suites numériques'),
      r('analyse', 18, 'Réviser les fonctions réelles'),
      r('analyse', 43, 'Réviser les développements limités'),
      r('analyse', 54, 'Réviser les courbes paramétrées'),
    ],
    exercises: [r('td-analyse', 1, 'TD Analyse — exercices')],
  },
  'QCM Algèbre S1': {
    course: [r('complexes', 1, 'Réviser les nombres complexes'), r('polynomes', 1, 'Réviser les polynômes et fractions'), r('euclidien', 1, "Réviser l'espace euclidien R^n")],
    exercises: [r('td-algebre', 1, 'TD Algèbre — Série 1 (complexes)'), r('td-algebre', 4, 'TD Algèbre — Série 2 (polynômes)'), r('td-algebre', 7, 'TD Algèbre — Série 1 (espace euclidien)')],
  },
  'Exercices Analyse S1 — corrigés': {
    course: [
      r('analyse', 12, 'Méthode — Théorème des gendarmes'),
      r('analyse', 29, 'Méthode — TVI et continuité'),
      r('analyse', 46, 'Exemple — Approximation par Taylor'),
      r('analyse', 50, 'Méthode — DL usuels'),
      r('analyse', 57, 'Méthode — Asymptotes d’une courbe'),
    ],
    exercises: [
      r('td-analyse', 1, 'TD Analyse — page 1'),
      r('td-analyse', 2, 'TD Analyse — page 2'),
      r('td-analyse', 3, 'TD Analyse — page 3'),
      r('td-analyse', 4, 'TD Analyse — page 4'),
      r('td-analyse', 5, 'TD Analyse — page 5'),
      r('td-analyse', 6, 'TD Analyse — page 6'),
    ],
  },
  'Examen Analyse 1 — corrigé': {
    course: [
      r('analyse', 16, 'Réviser — Suites récurrentes'),
      r('analyse', 40, 'Réviser — Dérivée et variations'),
      r('analyse', 50, 'Réviser — Développements limités usuels'),
      r('analyse', 59, 'Réviser — Points singuliers'),
    ],
    exercises: [r('examen', 1, "Énoncé de l'examen d'Analyse 1 (session provisoire)")],
  },
}

const FALLBACKS: { keys: string[]; sources: DeckSources }[] = [
  {
    keys: ['complexe'],
    sources: { course: [r('complexes', 1, 'Chapitre 1 — Nombres complexes'), r('complexes', 11, 'Forme exponentielle'), r('complexes', 14, 'Équations du second degré'), r('complexes', 21, 'Similitudes')], exercises: [r('td-algebre', 1, 'TD Algèbre — Nombres complexes')] },
  },
  {
    keys: ['polyn', 'fraction'],
    sources: { course: [r('polynomes', 1, 'Polynômes et fractions'), r('polynomes', 4, 'Division euclidienne'), r('polynomes', 15, 'Éléments simples')], exercises: [r('td-algebre', 4, 'TD Algèbre — Polynômes et fractions')] },
  },
  {
    keys: ['euclid', 'vecteur', 'scalaire'],
    sources: { course: [r('euclidien', 1, "Espace euclidien R^n"), r('euclidien', 9, 'Cauchy-Schwarz'), r('euclidien', 12, 'Gram-Schmidt')], exercises: [r('td-algebre', 7, 'TD Algèbre — Espace euclidien')] },
  },
  {
    keys: ['suite', 'fonction', 'dériv', 'limit', 'courbe', 'analyse'],
    sources: {
      course: [r('analyse', 5, 'Cours d’Analyse — Suites'), r('analyse', 18, 'Cours d’Analyse — Fonctions'), r('analyse', 43, 'Cours d’Analyse — Développements limités'), r('analyse', 54, 'Cours d’Analyse — Courbes paramétrées')],
      exercises: [r('td-analyse', 1, 'TD Analyse')],
    },
  },
]

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function getDeckSources(title: string): DeckSources {
  const exact = DECK_SOURCES[title]
  if (exact) return exact
  const folded = normalize(title)
  return FALLBACKS.find((entry) => entry.keys.some((key) => folded.includes(key)))?.sources ?? { course: [], exercises: [] }
}

export function sourcePageImage(ref: SourceRef): string {
  return `/sources/pages/${ref.doc}-p${ref.page}.jpg`
}

const COVER_PAGES: Record<SourceDocId, number> = {
  analyse: 5,
  complexes: 1,
  polynomes: 1,
  euclidien: 1,
  'td-algebre': 1,
  'td-analyse': 1,
  examen: 1,
}

export function sourceDocCover(docId: SourceDocId): string {
  return `/sources/pages/${docId}-p${COVER_PAGES[docId]}.jpg`
}

export function sourcePageUrl(ref: SourceRef): string {
  return `${SOURCE_DOCS[ref.doc].file}#page=${ref.page}`
}

export function sourceRefKey(ref: SourceRef): string {
  return `${ref.doc}:${ref.page}`
}
