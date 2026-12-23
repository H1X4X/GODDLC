import { Fragment, type ReactNode } from 'react'

// Renders card text with real formula layout. The decks write math in plain
// notation (u_{n+1}, x², a/b, √(...), lim_{x→0}, Σ_{i=1}^n). This keeps the
// same text and only changes how the math parts are displayed: subscripts,
// superscripts, stacked fractions, radicals and limits. No change to the
// stored card text is needed.

type Item = {
  node: ReactNode
  end: number
  /** Content to show when this item is the top or bottom of a fraction. */
  strip?: ReactNode
  factorial?: boolean
}

type Primary = {
  node: ReactNode
  end: number
  kind: 'group' | 'num' | 'var' | 'func' | 'sqrt' | 'const'
  strip?: ReactNode
}

const FUNCS = ['arcsin', 'arccos', 'arctan', 'sin', 'cos', 'tan', 'ln', 'exp', 'arg', 'lim', 'Re', 'Im', 'det', 'deg', 'max', 'min', 'pgcd', 'ppcm', 'Vect', 'card']

const SUP_CHARS = /^[\u00B9\u00B2\u00B3\u2070-\u207F]+/
const SUP_MAP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '−', '⁼': '=', '⁽': '(', '⁾': ')', 'ⁿ': 'n' }

function isDigit(ch: string | undefined) {
  return ch !== undefined && ch >= '0' && ch <= '9'
}
function isLatin(ch: string | undefined) {
  return ch !== undefined && /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(ch)
}
function isLetter(ch: string | undefined) {
  return ch !== undefined && /\p{L}/u.test(ch)
}
// Marks that attach to a variable: combining accents (z̄), primes (f′, u″),
// Unicode superscripts and subscripts (x², u₁) and factorial (n!).
function isMark(ch: string | undefined) {
  return ch !== undefined && /[\p{M}\u00B2\u00B3\u00B9\u2070-\u209F\u2032\u2033'!]/u.test(ch)
}

function matchFunc(s: string, i: number): string | null {
  for (const f of FUNCS) {
    if (s.startsWith(f, i) && !isLetter(s[i + f.length])) return f
  }
  return null
}

/** Index of the closing bracket for the opener at openIdx, or -1. */
function findClose(s: string, openIdx: number, end: number, open: string, close: string): number {
  if (open === close) {
    // Norm bars ‖...‖: the second bar closes the first.
    let seen = 0
    for (let i = openIdx; i < end; i++) {
      if (s[i] === open) {
        seen++
        if (seen === 2) return i
      }
    }
    return -1
  }
  let depth = 0
  for (let i = openIdx; i < end; i++) {
    if (s[i] === open) depth++
    else if (s[i] === close) {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

/** Closing bar of |...|. Bars used as separators (" | ") have spaces around them and are skipped. */
function findBarClose(s: string, openIdx: number, end: number): number {
  for (let i = openIdx + 1; i < end; i++) {
    if (s[i] === '|' && s[i - 1] !== ' ' && s[i - 1] !== '|') return i
  }
  return -1
}

function parseScript(s: string, j: number, end: number): { node: ReactNode; end: number } | null {
  const op = s[j]
  if (op !== '_' && op !== '^') return null
  const k = j + 1
  if (k >= end) return null
  if (s[k] === '{') {
    const close = findClose(s, k, end, '{', '}')
    if (close === -1) return null
    return { node: renderInline(s, k + 1, close), end: close + 1 }
  }
  if (op === '^' && s[k] === '(') {
    const close = findClose(s, k, end, '(', ')')
    if (close === -1) return null
    return { node: renderInline(s, k + 1, close), end: close + 1 }
  }
  const c = s[k]
  if (isLetter(c) || isDigit(c) || c === '∞' || c === '+' || c === '−' || c === '-') return { node: c, end: k + 1 }
  return null
}

function parsePrimary(s: string, i: number, end: number): Primary | null {
  const ch = s[i]
  if (ch === '(' || ch === '{') {
    const close = findClose(s, i, end, ch, ch === '(' ? ')' : '}')
    if (close === -1) return null
    const inner = renderInline(s, i + 1, close)
    return { node: [ch, ...inner, ch === '(' ? ')' : '}'], end: close + 1, kind: 'group', strip: ch === '(' ? inner : undefined }
  }
  if (ch === '[') {
    // Skip the opening bracket of French open intervals such as ]a, b[.
    const prev = i > 0 ? s[i - 1] : undefined
    if (prev !== undefined && (isLetter(prev) || isDigit(prev) || prev === ')' || prev === ']')) return null
    const close = findClose(s, i, end, '[', ']')
    if (close === -1) return null
    const inner = renderInline(s, i + 1, close)
    return { node: ['[', ...inner, ']'], end: close + 1, kind: 'group', strip: inner }
  }
  if (ch === '|') {
    const next = s[i + 1]
    if (!(isLetter(next) || isDigit(next) || next === '(' || next === '√' || next === '∞')) return null
    const close = findBarClose(s, i, end)
    if (close === -1) return null
    const inner = renderInline(s, i + 1, close)
    return { node: ['|', ...inner, '|'], end: close + 1, kind: 'group' }
  }
  if (ch === '‖' || ch === '⟨') {
    const closer = ch === '‖' ? '‖' : '⟩'
    const close = findClose(s, i, end, ch, closer)
    if (close === -1) return null
    const inner = renderInline(s, i + 1, close)
    return { node: [ch, ...inner, closer], end: close + 1, kind: 'group' }
  }
  if (ch === '√') {
    if (s[i + 1] === '(') {
      const close = findClose(s, i + 1, end, '(', ')')
      if (close !== -1) {
        const inner = renderInline(s, i + 2, close)
        return { node: sqrtNode(inner), end: close + 1, kind: 'sqrt' }
      }
    }
    const num = /^\d+(?:\.\d+)?/.exec(s.slice(i + 1, end))
    if (num) return { node: sqrtNode(num[0]), end: i + 1 + num[0].length, kind: 'sqrt' }
    if (isLetter(s[i + 1])) return { node: sqrtNode(s[i + 1]), end: i + 2, kind: 'sqrt' }
    return null
  }
  if (isDigit(ch)) {
    const m = /^\d+(?:[.,]\d+)?/.exec(s.slice(i, end))
    return { node: m![0], end: i + m![0].length, kind: 'num' }
  }
  if (ch === '∞') return { node: '∞', end: i + 1, kind: 'const' }
  const fn = matchFunc(s, i)
  if (fn) {
    if (i > 0 && isLatin(s[i - 1])) return null
    return { node: fn, end: i + fn.length, kind: 'func' }
  }
  if (isLetter(ch)) {
    if (isLatin(ch) && isLatin(s[i - 1])) return null
    let j = i + 1
    while (j < end && isMark(s[j])) j++
    // Do not treat a letter inside a word ("Sup", "l'axe") as a variable.
    if (isLatin(ch) && isLatin(s[j])) return null
    return { node: s.slice(i, j), end: j, kind: 'var' }
  }
  return null
}

function sqrtNode(inner: ReactNode): ReactNode {
  return (
    <span className="math-sqrt">
      <span className="math-radical" aria-hidden>
        √
      </span>
      <span className="math-radicand">{inner}</span>
    </span>
  )
}

function parseScripted(s: string, i: number, end: number): Item | null {
  const p = parsePrimary(s, i, end)
  if (!p) return null
  let node: ReactNode = p.node
  let strip = p.strip
  let j = p.end

  // Subscripts and superscripts: u_{n+1}, e^{iθ}, x^n, f^(n).
  while (j < end && (s[j] === '_' || s[j] === '^')) {
    const sc = parseScript(s, j, end)
    if (!sc) break
    node = (
      <Fragment>
        {node}
        {s[j] === '_' ? <sub>{sc.node}</sub> : <sup>{sc.node}</sup>}
      </Fragment>
    )
    strip = undefined
    j = sc.end
  }
  // Unicode superscripts after a group: (1+i)⁸, (x−1)².
  const sup = p.kind === 'group' ? SUP_CHARS.exec(s.slice(j, end)) : null
  if (sup) {
    const text = [...sup[0]].map((c) => SUP_MAP[c] ?? c).join('')
    node = (
      <Fragment>
        {node}
        <sup>{text}</sup>
      </Fragment>
    )
    strip = undefined
    j += sup[0].length
  }

  // Function calls and arguments: f(x), cos θ, ln(1 + x), sin x.
  if (p.kind === 'var' && s[j] === '(') {
    const close = findClose(s, j, end, '(', ')')
    if (close !== -1) {
      node = (
        <Fragment>
          {node}({renderInline(s, j + 1, close)})
        </Fragment>
      )
      strip = undefined
      j = close + 1
    }
  } else if (p.kind === 'func') {
    let k = j
    let spaced = false
    while (k < end && s[k] === ' ') {
      k++
      spaced = true
    }
    let arg: ReactNode = null
    let argEnd = k
    if (s[k] === '(' || s[k] === '{') {
      const close = findClose(s, k, end, s[k], s[k] === '(' ? ')' : '}')
      if (close !== -1) {
        arg = [s[k], ...renderInline(s, k + 1, close), s[k] === '(' ? ')' : '}']
        argEnd = close + 1
      }
    } else if (s[k] === '√' || isDigit(s[k]) || isLetter(s[k])) {
      const q = parsePrimary(s, k, end)
      if (q && (q.kind === 'var' || q.kind === 'num' || q.kind === 'sqrt')) {
        let an: ReactNode = q.node
        let ae = q.end
        while (ae < end && (s[ae] === '_' || s[ae] === '^')) {
          const sc = parseScript(s, ae, end)
          if (!sc) break
          an = (
            <Fragment>
              {an}
              {s[ae] === '_' ? <sub>{sc.node}</sub> : <sup>{sc.node}</sup>}
            </Fragment>
          )
          ae = sc.end
        }
        arg = an
        argEnd = ae
      }
    }
    if (arg !== null) {
      node = (
        <Fragment>
          {node}
          {spaced ? ' ' : ''}
          {arg}
        </Fragment>
      )
      strip = undefined
      j = argEnd
    }
  }

  let factorial = false
  if (s[j] === '!') {
    node = (
      <Fragment>
        {node}!
      </Fragment>
    )
    strip = undefined
    factorial = true
    j++
  }
  return { node, end: j, strip, factorial }
}

/** A product of adjacent factors with no space: 5z, 2kπ, 3√70. */
function parseTerm(s: string, i: number, end: number): Item | null {
  if (i > 0 && isLatin(s[i - 1]) && isLatin(s[i])) return null
  const first = parseScripted(s, i, end)
  if (!first) return null
  let node: ReactNode = first.node
  let j = first.end
  let factorial = first.factorial ?? false
  let single = true
  while (j < end) {
    const c = s[j]
    if (!(isLetter(c) || isDigit(c) || c === '√' || c === '(' || c === '[' || c === '‖' || c === '⟨')) break
    const nxt = parseScripted(s, j, end)
    if (!nxt) break
    node = (
      <Fragment>
        {node}
        {nxt.node}
      </Fragment>
    )
    j = nxt.end
    if (nxt.factorial) factorial = true
    single = false
  }
  return { node, end: j, strip: single ? first.strip : undefined, factorial }
}

function fracNode(num: ReactNode, den: ReactNode): ReactNode {
  return (
    <span className="math-frac" role="math">
      <span className="math-num">{num}</span>
      <span className="math-den">{den}</span>
    </span>
  )
}

function renderInline(s: string, start: number, end: number): ReactNode[] {
  const out: ReactNode[] = []
  let k = 0
  let i = start
  const pushText = (t: string) => {
    if (!t) return
    if (typeof out[out.length - 1] === 'string') out[out.length - 1] += t
    else out.push(t)
  }
  while (i < end) {
    // Links
    if (s.startsWith('http://', i) || s.startsWith('https://', i)) {
      const m = /^https?:\/\/\S+/.exec(s.slice(i, end))
      if (m) {
        out.push(
          <a key={k++} href={m[0]} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2 hover:text-accent-deep" onClick={(e) => e.stopPropagation()}>
            {m[0]}
          </a>,
        )
        i += m[0].length
        continue
      }
    }
    // Limits: lim_{x→0} with the tendency under "lim".
    if (s.startsWith('lim', i) && !isLetter(s[i - 1]) && !isLetter(s[i + 3]) && s[i + 3] === '_') {
      const sc = parseScript(s, i + 3, end)
      if (sc) {
        out.push(
          <span key={k++} className="math-lim" role="math">
            <span className="math-lim-name">lim</span>
            <span className="math-lim-sub">{sc.node}</span>
          </span>,
        )
        i = sc.end
        continue
      }
    }
    // Sums and products with limits: Σ_{i=1}^n, ∏ (X − z_i).
    if ((s[i] === 'Σ' || s[i] === '∏') && !isLetter(s[i - 1])) {
      const sym = s[i]
      let j = i + 1
      let sub: ReactNode = null
      let sup: ReactNode = null
      while (j < end && (s[j] === '_' || s[j] === '^')) {
        const sc = parseScript(s, j, end)
        if (!sc) break
        if (s[j] === '_') sub = sc.node
        else sup = sc.node
        j = sc.end
      }
      out.push(
        <span key={k++} className="math-op" role="math">
          <span className="math-op-sym">{sym}</span>
          {(sub || sup) && (
            <span className="math-op-limits">
              {sup && <span className="math-op-sup">{sup}</span>}
              {sub && <span className="math-op-sub">{sub}</span>}
            </span>
          )}
        </span>,
      )
      i = j
      continue
    }
    const term = parseTerm(s, i, end)
    if (term && term.end > i) {
      // Fraction: term / term
      let j = term.end
      while (j < end && s[j] === ' ') j++
      if (s[j] === '/' && s[j + 1] !== '/' && s[j + 1] !== '*' && s[j - 1] !== '/') {
        let d = j + 1
        while (d < end && s[d] === ' ') d++
        const den = parseTerm(s, d, end)
        if (den) {
          out.push(<Fragment key={k++}>{fracNode(term.strip ?? term.node, den.strip ?? den.node)}</Fragment>)
          i = den.end
          continue
        }
      }
      out.push(<Fragment key={k++}>{term.node}</Fragment>)
      i = term.end
      continue
    }
    pushText(s[i])
    i++
  }
  return out
}

export function MathText({ text }: { text: string }) {
  return <span className="math-text">{renderInline(text, 0, text.length)}</span>
}
