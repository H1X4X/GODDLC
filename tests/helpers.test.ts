import { expect, test } from 'bun:test'
import { MAX_BULK_CARDS, parseCards } from '../src/shared/parseCards'
import { sniffImageType } from '../src/worker/images'
import { clearUser } from '../src/worker/seed'

test('parseCards accepts dash, colon, em dash and tab separators', () => {
  const parsed = parseCards('bonjour - hello\nmerci:thank you\nau revoir\tgoodbye\noui — yes\nno separator line\n: missing term\nmissing definition:')
  expect(parsed).toEqual([
    { term: 'bonjour', definition: 'hello' },
    { term: 'merci', definition: 'thank you' },
    { term: 'au revoir', definition: 'goodbye' },
    { term: 'oui', definition: 'yes' },
  ])
  expect(MAX_BULK_CARDS).toBe(500)
})

test('parseCards keeps dashes inside the definition', () => {
  expect(parseCards('x - un - deux')[0]).toEqual({ term: 'x', definition: 'un - deux' })
})

test('sniffImageType recognises real image signatures and rejects other bytes', () => {
  const ascii = (text: string) => new TextEncoder().encode(text)
  expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('image/png')
  expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
  expect(sniffImageType(ascii('GIF89a....'))).toBe('image/gif')
  expect(sniffImageType(new Uint8Array([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP')]))).toBe('image/webp')
  expect(sniffImageType(ascii('<svg xmlns='))).toBeNull()
  expect(sniffImageType(ascii('not an image'))).toBeNull()
})

test('clearing a library removes mistakes and stored card images', async () => {
  const executed: string[] = []
  const deletedImages: string[] = []
  const db = {
    prepare(sql: string) {
      return {
        bind() {
          return {
            sql,
            all: async () => ({ results: [{ image_key: 'public/cards/c1/a.png' }] }),
            run: async () => {
              executed.push(sql)
              return { meta: { changes: 1 } }
            },
          }
        },
      }
    },
    async batch(statements: { sql: string }[]) {
      for (const statement of statements) executed.push(statement.sql)
    },
  } as unknown as D1Database
  const files = {
    async delete(keys: string[]) {
      deletedImages.push(...keys)
    },
  } as unknown as R2Bucket

  await clearUser(db, 'public', files)

  expect(deletedImages).toEqual(['public/cards/c1/a.png'])
  for (const table of ['mistakes', 'sessions', 'card_progress', 'cards', 'decks']) {
    expect(executed).toContain(`DELETE FROM ${table} WHERE owner_sub = ?`)
  }
  expect(executed.some((sql) => sql.startsWith('UPDATE users SET seeded_at = NULL'))).toBe(true)
})
