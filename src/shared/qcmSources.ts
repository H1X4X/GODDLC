// Which course card explains each starter QCM question. The key is the
// question text of the QCM card (between "QCM — " and " — A)"). The value
// names the deck and the card term. At request time the server resolves the
// names to the user's own deck and card ids, so links survive reseeding.
// QCM cards without an entry fall back to keyword matching.

export type QcmSourceRef = { deck: string; term: string }

const SUITES = 'Analyse S1 — Suites numériques'
const FONCTIONS = 'Analyse S1 — Fonctions et dérivées'
const DL = 'Analyse S1 — Développements limités'
const COURBES = 'Analyse S1 — Courbes paramétrées'
const COMPLEXES = 'Nombres complexes'
const POLYNOMES = 'Polynômes et fractions rationnelles'
const EUCLIDIEN = 'Espace euclidien R^n'
const EXAMEN = 'Examen Analyse 1 — corrigé'

export const QCM_SOURCES: Record<string, QcmSourceRef> = {
  // QCM Analyse S1
  'La suite u_n = (−1)^n/n …': { deck: SUITES, term: 'Suite bornée × suite qui tend vers 0' },
  'Toute suite croissante et majorée …': { deck: SUITES, term: 'Théorème de convergence monotone' },
  'lim_{n→+∞} (2n+1)/(n+3)': { deck: SUITES, term: 'Formes indéterminées' },
  'u_n ≤ v_n ≤ w_n, u_n → 3 et w_n → 3. Alors v_n …': { deck: SUITES, term: 'Théorème des gendarmes' },
  'Si u_{n+1} = f(u_n) converge vers ℓ et f est continue, alors …': { deck: SUITES, term: 'Suite récurrente u_{n+1} = f(u_n)' },
  'Si (u_n) converge vers ℓ, la suite (u_{2n}) …': { deck: SUITES, term: 'Suites extraites paires et impaires' },
  'lim_{x→0} sin x / x': { deck: FONCTIONS, term: 'Prolongement par continuité' },
  'f continue sur [a,b] et f(a)·f(b) < 0. Alors …': { deck: FONCTIONS, term: 'Corollaire du TVI (racine)' },
  'Le théorème de Rolle demande …': { deck: FONCTIONS, term: 'Théorème de Rolle' },
  'Si f′(x) > 0 sur I, alors f est …': { deck: FONCTIONS, term: 'Signe de f′ et sens de variation' },
  'La dérivée de ln(1 + x²) est …': { deck: FONCTIONS, term: 'Dérivée de f ∘ g' },
  'La tangente à la courbe de f en x₀ a pour équation …': { deck: FONCTIONS, term: 'Équation de la tangente' },
  "DL de e^x à l'ordre 3 en 0": { deck: DL, term: 'DL de exp(x) en 0' },
  "DL de 1/(1−x) à l'ordre n en 0": { deck: DL, term: 'DL de 1/(1 − x) en 0' },
  'lim_{x→0} (sin x − x)/x³': { deck: DL, term: 'Utiliser un DL pour lever une indétermination' },
  'f paire et DL en 0 : les termes sont …': { deck: DL, term: 'DL et parité' },
  'La dérivée de (g∘f) est …': { deck: FONCTIONS, term: 'Dérivée de f ∘ g' },
  'Si |f′(x)| ≤ M sur I, alors …': { deck: FONCTIONS, term: 'Inégalité des accroissements finis' },
  'Tangente verticale en t₀ pour (x(t), y(t)) si …': { deck: COURBES, term: 'Tangente horizontale, tangente verticale' },
  'Point stationnaire de (x(t), y(t)) en t₀ si …': { deck: COURBES, term: 'Point stationnaire (singulier)' },
  'y(t)/x(t) → a et y(t) − a x(t) → b. La droite y = ax + b est …': { deck: COURBES, term: 'Asymptote oblique' },
  'lim_{x→+∞} (x − ln(1 + x²))': { deck: EXAMEN, term: 'Examen Ex2.2 — Limites de f en −∞ et +∞' },

  // QCM Algèbre S1
  'i² vaut …': { deck: COMPLEXES, term: 'Le nombre i' },
  '|z| vaut … pour z = a + ib': { deck: COMPLEXES, term: 'Module' },
  'z est réel si et seulement si …': { deck: COMPLEXES, term: 'Critère : réel ou imaginaire pur' },
  'arg(z z′) vaut …': { deck: COMPLEXES, term: 'Propriétés des arguments' },
  '(cos θ + i sin θ)^n = …': { deck: COMPLEXES, term: 'Formule de Moivre' },
  "Formule d'Euler : cos θ = …": { deck: COMPLEXES, term: "Formule d'Euler" },
  'Pour z ≠ 0, 1/z = …': { deck: COMPLEXES, term: "Inverse d'un complexe non nul" },
  'az² + bz + c = 0 avec a, b, c réels et Δ < 0. Les racines sont …': { deck: COMPLEXES, term: 'Équation du second degré à coefficients réels' },
  "Une similitude directe s'écrit …": { deck: COMPLEXES, term: 'Similitude directe, similitude indirecte' },
  "Rotation de centre Ω(ω) et d'angle θ": { deck: COMPLEXES, term: 'Écriture complexe des transformations' },
  'deg(PQ) = …': { deck: POLYNOMES, term: 'Degré de la somme et du produit' },
  'Le reste de la division de P par X − a vaut …': { deck: POLYNOMES, term: 'Reste de la division par X − a' },
  'a est racine de P si et seulement si …': { deck: POLYNOMES, term: "Racine d'un polynôme" },
  'Un polynôme non nul de degré n a …': { deck: POLYNOMES, term: 'Nombre de racines' },
  'Dans C[X], les polynômes irréductibles sont …': { deck: POLYNOMES, term: 'Polynôme irréductible' },
  "Théorème de D'Alembert-Gauss : tout polynôme non constant de C[X] …": { deck: POLYNOMES, term: "Théorème de D'Alembert-Gauss" },
  'Une famille orthogonale de vecteurs non nuls est …': { deck: EUCLIDIEN, term: 'Famille orthogonale' },
  'Dans une base orthonormale, la coordonnée x_i de X vaut …': { deck: EUCLIDIEN, term: 'Base orthonormale' },
  'Inégalité de Cauchy-Schwarz': { deck: EUCLIDIEN, term: 'Inégalité de Cauchy-Schwarz' },
  'Dans Gram-Schmidt, u_i = …': { deck: EUCLIDIEN, term: 'Orthonormalisation de Gram-Schmidt' },
  "L'écart angulaire θ entre X et Y non nuls vérifie …": { deck: EUCLIDIEN, term: 'Angle entre deux vecteurs' },
  'Dans R³, la base canonique est …': { deck: EUCLIDIEN, term: 'Base orthonormale' },
}
