import assert from 'node:assert/strict'
import { arrange, match, swap, cropFor } from '../src/layout.mjs'
import { describe, labOf } from '../src/color.mjs'
import { defaultSettings, allocations, recommend } from '../src/select.mjs'
let seed = 1234
function rand() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
function demo(i) {
  const lab = labOf(255 * rand(), 255 * rand(), 255 * rand())
  return {
    id: 'id-' + i,
    name: 'file' + i,
    ar: 0.28 + rand() * 2.1,
    box: i % 7 === 0 ? [0.27, 0.3, 0.81, 0.78, 0.7] : null,
    lab,
    ...describe(lab),
    quality: 0.79,
    labels: [i % 5],
    rank: [0.6, 0.6, 0.6, 0.6, 0.6],
  }
}
const list = Array.from({ length: 500 }, (_, i) => demo(i))
let total = 0,
  slow = 0
for (const ratio of [
  [1, 5],
  [9, 16],
  [4, 5],
  [1, 1],
  [7680, 4206],
  [16, 9],
  [5, 1],
])
  for (const n of [1, 2, 5, 10, 14, 17, 30, 61, 100, 166, 220, ...(ratio[0] === 1 ? [500] : [])]) {
    const s = {
        ...defaultSettings(),
        ratio,
        year: ['2026', '1990', '2017', '2034', '2589'][n % 5],
      },
      items = list.slice(0, n)
    const start = performance.now(),
      plan = arrange(items, s)
    slow = Math.max(slow, performance.now() - start)
    assert.equal(plan.frames.length, n)
    assert.equal(new Set(plan.frames.map(f => f.id)).size, n)
    const shapes = [...plan.frames, ...plan.blocks, ...plan.fill],
      mask = new Uint8Array(367 * 283)
    for (const r of shapes) {
      assert.ok(
        r.w > 0 &&
          r.h > 0 &&
          r.x >= -1e-6 &&
          r.y >= -1e-6 &&
          r.x + r.w <= 1.000001 &&
          r.y + r.h <= 1.000001
      )
      for (let y = Math.round(r.y * 283 + 1e-8); y < Math.round((r.y + r.h) * 283 + 1e-8); y++)
        for (let x = Math.round(r.x * 367 + 1e-8); x < Math.round((r.x + r.w) * 367 + 1e-8); x++)
          mask[y * 367 + x]++
    }
    assert.ok(
      mask.every(v => v === 1),
      'pixel coverage ' + s.year + ' ' + n + ' ' + ratio.join('/')
    )
    if (n > 1) {
      let a = plan.frames[0].id
      swap(plan, 0, n - 1, items, s)
      assert.equal(plan.frames[n - 1].id, a)
    }
    total++
  }
assert.deepEqual(match([9, 2, 7, 6, 4, 3, 5, 8, 1], 3), [1, 0, 2])
for (let n = 1; n <= 500; n++) {
  let w = Array.from({ length: 5 }, () => Math.floor(rand() * 99))
  assert.equal(
    allocations(w, n).reduce((s, x) => s + x),
    n
  )
}
let s = defaultSettings()
s.target = 100
let r = recommend(list, s)
assert.equal(r.count, 100)
assert.deepEqual(r.used, [30, 20, 20, 20, 10])
list[0].mark = 'no'
list[263].mark = 'yes'
list[1].group = 'T'
list[2].group = 'T'
recommend(list, s)
assert(!list[0].chosen && list[263].chosen && !(list[1].chosen && list[2].chosen))
console.log(total, 'layouts, no holes/overlaps, 500 quota checks. Worst layout ms', slow.toFixed(1))
