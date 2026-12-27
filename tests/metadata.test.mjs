import assert from 'node:assert/strict'
import parser from '../node_modules/exifr/dist/lite.esm.mjs'
import {
  stamp,
  fallback,
  editorOf,
  timeGroups,
  calendar,
  readMetadata,
  mergeMeta,
  compareShots,
  META,
} from '../src/time.mjs'
import fixture from './headers.cjs'
const { jpg, xmp, exif, marker } = fixture
const inspect = (parts = [], name = 'IMG_20240501_102030.jpg', folder = '2026/2026.10.1/') =>
  readMetadata(new File([jpg(parts)], name, { type: 'image/jpeg' }), folder + name, 2026, parser)
const base = await inspect([exif()])
assert.deepEqual(base, {
  date: '2026-01-02',
  time: '07:30:15',
  editor: 'LR',
  source: '相机',
  metaVer: META,
})
assert.equal((await inspect([exif('2026:12:31 23:19:56', 'Adobe Photoshop 2026')])).editor, 'PS')
const tag = xmp(
  'xmp:CreatorTool="Adobe Photoshop 2025" exif:DateTimeOriginal="2026-03-04T00:07:58+09:00">'
)
assert.deepEqual(await inspect([tag]), {
  date: '2026-03-04',
  time: '00:07:58',
  source: 'XMP',
  editor: 'PS',
  metaVer: META,
})
assert.deepEqual(await inspect([exif(), tag]), { ...base, editor: 'LR+PS' })
const neutral = xmp(
  'xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmp:ModifyDate="2024-01-11T00:00:00Z" dc:title="Photoshop trip">'
)
assert.deepEqual(await inspect([neutral, marker(237, Buffer.from('Photoshop 3.0\0'))]), {
  date: '2026-10-01',
  time: '',
  source: '文件夹',
  editor: '',
  metaVer: META,
})
assert.equal(
  (
    await inspect([
      xmp('><stEvt:softwareAgent>Adobe Photoshop Lightroom Classic 15</stEvt:softwareAgent>'),
    ])
  ).editor,
  'LR'
)
assert.equal((await inspect([xmp("tiff:Software='Adobe Photoshop CS6'>")])).editor, 'PS')
assert.equal(editorOf(['Snapseed', 'Camera Raw', 'Apple Photos', 'Sony 2.0']), '')
assert.equal((await inspect([exif('0000:00:00 00:00:00', 'ILCE-7')])).date, '2026-10-01')
assert(!stamp('DSC_0202601010'))
assert(!stamp('2026:02:29 00:15:00'))
assert(!stamp('2026-11-31'))
assert.equal(stamp('20240229').date, '2024-02-29')
assert.equal(stamp('IMG_20261230235916.jpg', '文件名').time, '23:59:16')
assert.equal(stamp('2026-1-2T23:59:58.351-08:00').date, '2026-01-02')
assert.equal(stamp('IMG_20261230_245025.jpg', '文件名').time, '')
for (const str of [
  '2026.1.2',
  '2026/1/02',
  '2026年1月2日',
  '2026/1月2日',
  '2026-01-02',
  '20260102',
  '2026.1.2成片',
  '1.2',
]) {
  assert.equal(fallback('1.jpg', str + '/JPEG/1.jpg', 2026).date, '2026-01-02', str)
}
assert.equal(fallback('20260102_071235.JPG', '', 2026).time, '07:12:35')
assert.equal(fallback('IMG_013245.JPG', '2026/JPEG/IMG_013245.JPG', 2026).date, '')
const old = { chosen: true, mark: 'yes', date: '2025-11-22', source: '文件名' }
mergeMeta(old, base)
assert.equal(old.date, '2026-01-02')
assert.equal(old.mark, 'yes')
mergeMeta(old, fallback('20250101.jpg', '', 2026))
assert.equal(old.date, '2026-01-02')
const records = ['', '14:10:10', '08:11:59', '09:40:59', '11:10:59'].map((time, i) => ({
  ...base,
  name: i + '.jpg',
  time,
  chosen: i === 1,
}))
records.push({ name: '0', date: '', time: '' }, { name: '1', date: '2026-11-13', time: '10:30:00' })
records.sort(compareShots)
assert.equal(records[0].time, '08:11:59')
assert.equal(records.at(-1).date, '')
assert.equal(timeGroups(records, 'month').length, 3)
assert.equal(timeGroups(records, 'day').length, 3)
assert.equal(timeGroups(records, 'session').length, 6)
assert.equal(calendar(records, '2026-01').items.length, 5)
assert.equal(calendar(records, '?').items.length, 1)
assert.equal(calendar(records, '', '2026-11-13').items.length, 1)
console.log(
  'PASS: EXIF, XMP, editor history, folder formats, time zone, invalid dates, missing metadata, 90-minute sessions and calendar index'
)

import { recommend, defaultSettings } from '../src/select.mjs'
const cfg = { ...defaultSettings(2026), weights: [0, 20, 0, 0, 0], target: 1 }
const plain = {
  ...base,
  id: 'straight',
  name: 'a.jpg',
  editor: '',
  quality: 0.95,
  rank: [0, 0.99, 0, 0, 0],
  labels: [1],
  group: 'burst',
  band: 1,
}
const edited = {
  ...plain,
  id: 'edited',
  name: 'b.jpg',
  editor: 'PS',
  quality: 0.49,
  rank: [0, 0.53, 0, 0, 0],
}
function choose(cfg, ...list) {
  const work = list.map(x => ({ ...x }))
  recommend(work, cfg)
  return work.filter(x => x.chosen).map(x => x.id)
}
assert.equal(cfg.preferEdited, true)
assert.deepEqual(choose(cfg, plain, edited), ['edited'])
assert.deepEqual(choose({ ...cfg, preferEdited: false }, plain, edited), ['straight'])
assert.deepEqual(choose(cfg, plain, { ...edited, editor: 'LR', group: 'diff' }), ['edited'])
assert.deepEqual(choose(cfg, plain, { ...edited, editor: 'LR+PS', group: 'diff' }), ['edited'])
assert.deepEqual(choose(cfg, plain, { ...edited, labels: [2] }), ['straight'])
assert.deepEqual(choose(cfg, plain, { ...edited, weak: true }), ['straight'])
assert.deepEqual(choose(cfg, plain, { ...edited, quality: 0.1 }), ['straight'])
assert.deepEqual(choose(cfg, plain, { ...edited, mark: 'no' }), ['straight'])
assert.deepEqual(choose(cfg, { ...plain, mark: 'yes' }, edited), ['straight'])
assert.deepEqual(choose(cfg, plain, { ...edited, date: '2025-10-22' }), ['straight'])
assert.deepEqual(choose({ ...cfg, yearOnly: false }, plain, { ...edited, date: '2025-10-22' }), [
  'edited',
])
assert.deepEqual(choose({ ...cfg, target: 2 }, plain, edited), ['edited'])
assert.deepEqual(choose({ ...cfg, target: 2 }, plain, { ...edited, group: 'diff' }), [
  'straight',
  'edited',
])
console.log(
  'PASS: LR/PS priority and opt-out, topic, year, manual overrides, quality threshold, similar bursts, unedited fallback'
)
