import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { MathText } from '../src/app/components/MathText'
import { decks } from '../src/worker/seed'

function html(text: string) {
  return renderToStaticMarkup(<MathText text={text} />)
}
function plainText(text: string) {
  return html(text).replace(/<[^>]+>/g, '')
}

test('subscripts, superscripts and square roots get real layout', () => {
  expect(html('u_{n+1}')).toContain('u<sub>n+1</sub>')
  expect(html('e^{iθ}')).toContain('e<sup>iθ</sup>')
  expect(html('x^n')).toContain('x<sup>n</sup>')
  expect(html('√(a² + b²)')).toContain('class="math-sqrt"')
  expect(html('√(a² + b²)')).toContain('class="math-radicand"')
  expect(plainText('√(a² + b²)')).toBe('√a² + b²')
})

test('fractions stack the numerator over the denominator', () => {
  expect(html('1/2')).toContain('class="math-frac"')
  expect(html('(u_n + 6)/(n + 1)')).toMatch(/math-num">u<sub>n<\/sub> \+ 6</)
  expect(html('(u_n + 6)/(n + 1)')).toMatch(/math-den">n \+ 1</)
  expect(html('1/√2')).toContain('math-frac')
  expect(html('3√70')).not.toContain('math-frac')
  expect(html('(u_n + 6 − u_n²)/(√(u_n + 6) + u_n)')).toContain('math-frac')
  expect(html('(1+i)⁸/(1−i)⁴')).toContain('math-frac')
})

test('limits and sums show their bounds', () => {
  expect(html('lim_{x→0} sin x / x')).toContain('class="math-lim"')
  expect(html('lim_{x→0} sin x / x')).toContain('class="math-lim-sub"')
  expect(html('Σ_{i=1}^n x_i')).toContain('class="math-op"')
  expect(html('Σ_{i=1}^n x_i')).toContain('class="math-op-sub"')
})

test('slashes in prose and links stay normal text', () => {
  expect(html('niveau Maths Sup / Prépa')).not.toContain('math-frac')
  const link = html('Vidéo : https://www.youtube.com/watch?v=5Kzf8sKrodI')
  expect(link).toContain('href="https://www.youtube.com/watch?v=5Kzf8sKrodI"')
  expect(html('QCM — i² vaut … — A) 1 | B) −1 | C) i | D) −i')).not.toContain('math-frac')
})

test('every seeded card renders without raw script marks left over', () => {
  let count = 0
  for (const deck of decks) {
    for (const [term, definition] of deck.cards) {
      for (const text of [term, definition]) {
        const out = html(text)
        const plain = out.replace(/<[^>]+>/g, '')
        expect(plain.includes('_{')).toBe(false)
        expect(plain.includes('^{')).toBe(false)
        count++
      }
    }
  }
  expect(count).toBeGreaterThan(600)
})
