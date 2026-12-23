import { expect, test } from 'bun:test'
import { compareAnswer } from '../src/shared/matchAnswer'

test('an exact answer matches even with other case, accents or punctuation', () => {
  expect(compareAnswer('il existe m tel que u_n ≤ m pour tout n', 'Il existe M tel que u_n ≤ M pour tout n.').verdict).toBe('match')
  expect(compareAnswer('theoreme des gendarmes', 'Théorème des gendarmes').verdict).toBe('match')
  expect(compareAnswer('1 / 2', '1/2').verdict).toBe('match')
  expect(compareAnswer('  Module  ', 'module').verdict).toBe('match')
})

test('a small typo is close, a different answer does not match', () => {
  const typo = compareAnswer('Theoreme des gendarm', 'Théorème des gendarmes')
  expect(typo.verdict).toBe('close')
  expect(typo.similarity).toBeGreaterThan(0.78)
  expect(compareAnswer('bonjour', 'Théorème des gendarmes').verdict).toBe('miss')
  expect(compareAnswer('', 'Théorème des gendarmes').verdict).toBe('miss')
  expect(compareAnswer('   ', 'Théorème des gendarmes').verdict).toBe('miss')
})
