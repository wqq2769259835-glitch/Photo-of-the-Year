import { test } from 'node:test'
import assert from 'node:assert/strict'

// Supply just the browser APIs used by intake and FileReader in this test process.
globalThis.document = { getElementById: () => null }
globalThis.location = { hostname: 'localhost' }
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: { userAgent: 'iPhone', maxTouchPoints: 5 },
})
const reads = []
globalThis.FileReader = class {
  async readAsArrayBuffer(file) {
    reads.push(file.size)
    this.result = await file.arrayBuffer()
    this.onload?.()
  }
}
const { batchSize, inputIndex, inspectFile, fullOf } = await import('../src/preview-source.mjs')
const { intake } = await import('../src/import-task.mjs')
const { defaultSettings } = await import('../src/select.mjs')
const job = () => intake('normal', defaultSettings(), true)
const fixture = (name, marker = 1) => {
  const bytes = new Uint8Array(768 * 1024)
  bytes[310 * 1024] = marker
  return new File([bytes], name, { type: 'image/jpeg' })
}
const inspect = (file, doc = { photos: [] }, task = job()) =>
  inspectFile(file, task, doc, inputIndex(doc), () => {})

test('iOS multi-select is split into groups after handoff, with a separate opt-out', () => {
  const prefs = defaultSettings()
  assert.equal(job().quick, true)
  assert.equal(batchSize, 8)
  assert.equal(Math.ceil(121 / batchSize), 16)
  assert.equal(intake('normal', { ...prefs, quick: false }, true).quick, false)
  assert.equal(intake('normal', prefs, true, true).quick, false)
  assert.equal(intake('dir', prefs, true).quick, false)
})

test('large new originals defer a full read, similar samples do not drop distinct files', async () => {
  const file = fixture('landscape.jpg')
  reads.length = 0
  const first = await inspect(file)
  assert.equal(first.bytes, undefined)
  assert.deepEqual(reads, [256 * 1024])
  const photo = { id: first.id, name: file.name, sample: first.sample, size: file.size, file }
  const doc = { photos: [photo] }
  const different = await inspect(fixture('different.jpg', 2), doc)
  assert.equal(different.sample, first.sample)
  assert.equal(different.existing, undefined)
  assert.notEqual(different.id, fullOf(photo))
  const same = await inspect(fixture('renamed.jpg'), doc)
  assert.equal(same.existing, photo)
  assert.equal(same.id, first.id)
})

test('a preview-only draft relinks a matching name, never an ambiguous candidate', async () => {
  const file = fixture('picture.jpg')
  const first = await inspect(file)
  const photo = {
    id: first.id,
    name: file.name,
    sample: first.sample,
    size: file.size,
    missing: true,
  }
  const doc = { photos: [photo] }
  assert.equal((await inspect(fixture('other.jpg'), doc)).existing, undefined)
  assert.equal(
    (await inspect(file, { photos: [photo, { ...photo, id: 'another' }] })).existing,
    undefined
  )
  assert.equal((await inspect(file, doc)).existing, photo)
  assert.ok(fullOf(photo))
})

test('empty and cancelled inputs produce clear failures', async () => {
  await assert.rejects(inspect(new File([], 'empty.heic')), /空文件/)
  const task = job()
  task.controller.abort()
  await assert.rejects(inspect(fixture('stopped.jpg'), { photos: [] }, task), /取消/)
})
