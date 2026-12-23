import { expect, test } from 'bun:test'
import fs from 'node:fs'
import path from 'node:path'
import { decks } from '../src/worker/seed'
import { SOURCE_DOCS, SOURCE_DOC_ORDER, getDeckSources, sourceDocCover, sourcePageImage, sourcePageUrl } from '../src/shared/sources'

const root = process.cwd()

test('every seeded deck has course/TD page references whose previews and PDFs exist', () => {
  for (const deck of decks) {
    const sources = getDeckSources(deck.title)
    const refs = [...sources.course, ...sources.exercises]
    expect(refs.length, deck.title).toBeGreaterThan(0)
    for (const ref of refs) {
      const image = path.join(root, 'public', sourcePageImage(ref).slice(1))
      const pdf = path.join(root, 'public', SOURCE_DOCS[ref.doc].file.slice(1))
      expect(fs.existsSync(image), image).toBe(true)
      expect(fs.existsSync(pdf), pdf).toBe(true)
      expect(sourcePageUrl(ref)).toBe(`${SOURCE_DOCS[ref.doc].file}#page=${ref.page}`)
      expect(ref.page).toBeGreaterThanOrEqual(1)
      expect(ref.page).toBeLessThanOrEqual(SOURCE_DOCS[ref.doc].pages)
    }
  }
})

test('all bundled course PDFs have a cover preview', () => {
  for (const id of SOURCE_DOC_ORDER) {
    expect(fs.existsSync(path.join(root, 'public', SOURCE_DOCS[id].file.slice(1))), SOURCE_DOCS[id].file).toBe(true)
    expect(fs.existsSync(path.join(root, 'public', sourceDocCover(id).slice(1))), sourceDocCover(id)).toBe(true)
  }
})
