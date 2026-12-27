import { clamp, defaultSettings } from './select.mjs'
import { geometry, arrange, refreshInk } from './layout.mjs'
import { describe } from './color.mjs'
import { bounded } from './media.mjs'
export const key = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
export const maxOriginal = 512 * 1024 * 1024
export const newDoc = s => ({
  id: key(),
  settings: s || defaultSettings(),
  photos: [],
  plan: null,
  stage: 'gallery',
  created: Date.now(),
  updated: Date.now(),
  originalBytes: 0,
  issues: [],
  duplicates: 0,
})
let pendingDB
const bucketNames = ['projects', 'thumbs', 'files']
function openDB() {
  if (!pendingDB)
    pendingDB = new Promise((ok, no) => {
      const req = indexedDB.open('annual-frames-local', 1)
      req.onupgradeneeded = () => {
        for (const name of bucketNames)
          if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name)
      }
      req.onsuccess = () => {
        req.result.onversionchange = () => {
          req.result.close()
          pendingDB = null
        }
        ok(req.result)
      }
      req.onblocked = () => no(Error('请关闭其他正在使用年度影像的标签页'))
      req.onerror = () => no(req.error)
    })
  return pendingDB
}
async function tx(names, mode, fn) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const t = db.transaction(names, mode),
      res = fn(t)
    t.oncomplete = () => resolve(res?.result)
    t.onerror = t.onabort = () => reject(t.error || Error('本机存储不可用'))
  })
}
const read = (table, id) => tx([table], 'readonly', t => t.objectStore(table).get(id))
const write = (table, id, value) =>
  tx([table], 'readwrite', t => t.objectStore(table).put(value, id))
const prefix = (doc, p) => doc.id + '/' + p.id
export function photoFile(doc, p) {
  if (p.file) return Promise.resolve(p.file)
  if (p.stored) {
    return read('files', prefix(doc, p)).then(b => {
      if (!b) {
        p.missing = true
        p.stored = false
        return null
      }
      return new File([b.bytes || b], p.name, { type: b.type || '' })
    })
  }
  return Promise.resolve(null)
}
export async function keep(doc, p, signal, cached, onlyThumb = false) {
  if (doc.demo) return
  const id = prefix(doc, p)
  await write('thumbs', id, await p.thumb.arrayBuffer())
  if (!onlyThumb) await keepOriginal(doc, p, signal, cached)
}
export async function keepOriginal(doc, p, signal, cached) {
  const id = prefix(doc, p)
  if (
    signal?.aborted ||
    p.stored ||
    !p.file ||
    doc.noMoreSpace ||
    p.size + doc.originalBytes > maxOriginal
  )
    return
  try {
    // ArrayBuffer also works in WebKit stores that reject File/Blob values.
    await write('files', id, {
      bytes: cached || (await bounded(() => p.file.arrayBuffer(), signal)),
      type: p.file.type,
    })
    p.stored = true
    doc.originalBytes += p.file.size
    if (cached) delete p.file
  } catch {
    if (!signal?.aborted) doc.noMoreSpace = true
  }
}
function compactPhoto(p) {
  const { file, thumb, src, missing, ...obj } = p
  return obj
}
function serialize(doc) {
  return {
    format: 'annual-frames',
    version: 1,
    id: doc.id,
    settings: doc.settings,
    stage: doc.stage,
    plan: doc.plan,
    batchPending: !!doc.batchPending,
    originalBytes: doc.originalBytes,
    updated: doc.updated,
    created: doc.created,
    duplicates: doc.duplicates,
    issues: doc.issues.slice(-75),
    photos: doc.photos.map(compactPhoto),
  }
}
export async function save(doc) {
  if (doc.demo || !doc.id || doc.deleted) return
  doc.updated = Date.now()
  return write('projects', doc.id, serialize(doc))
}
export async function historyList() {
  const all = await tx(['projects'], 'readonly', t => t.objectStore('projects').getAll())
  return all
    .sort((a, b) => b.updated - a.updated)
    .map(d => ({
      id: d.id,
      year: d.settings.year,
      updated: d.updated,
      count: d.photos.length,
      chosen: d.photos.filter(p => p.chosen).length,
      stored: d.photos.filter(p => p.stored).length,
    }))
}
export function attach(p, b) {
  if (p.src) URL.revokeObjectURL(p.src)
  p.thumb = b
  p.src = b ? URL.createObjectURL(b) : ''
  return p
}
export function release(doc) {
  for (const p of doc?.photos || [])
    if (p.src) {
      URL.revokeObjectURL(p.src)
      p.src = ''
    }
}
export async function resume(id) {
  const d = await read('projects', id)
  if (!d) throw Error('本机没有找到该草稿，可尝试载入工程文件')
  d.settings = { ...defaultSettings(d.settings.year), ...d.settings }
  for (let i = 0; i < d.photos.length; i += 36) {
    await Promise.all(
      d.photos.slice(i, i + 36).map(async p => {
        const thumb = await read('thumbs', prefix(d, p))
        attach(
          p,
          thumb && !(thumb instanceof Blob) ? new Blob([thumb], { type: 'image/jpeg' }) : thumb
        )
        p.missing = !p.stored || !thumb
      })
    )
  }
  if (d.photos.some(p => !p.thumb)) d.stage = 'gallery'
  return d
}
export async function erase(id) {
  return tx(bucketNames, 'readwrite', t => {
    t.objectStore('projects').delete(id)
    for (const table of ['thumbs', 'files'])
      t.objectStore(table).delete(IDBKeyRange.bound(id + '/', id + '/\uffff'))
  })
}
const asData = blob =>
  new Promise((ok, no) => {
    let r = new FileReader()
    r.onload = () => ok(r.result)
    r.onerror = () => no(r.error)
    r.readAsDataURL(blob)
  })
export async function portable(doc, progress) {
  let d = serialize(doc)
  delete d.id
  delete d.originalBytes
  d.issues = []
  const parts = []
  let header = JSON.stringify({ ...d, photos: undefined })
  parts.push(header.slice(0, -1) + ',"photos":[')
  for (let i = 0; i < d.photos.length; i++) {
    const row = d.photos[i]
    delete row.stored
    const img = doc.photos[i].thumb
    // Include small previews, never camera originals or machine paths.
    if (img) row.preview = await asData(img)
    parts.push((i ? ',' : '') + JSON.stringify(row))
    delete row.preview
    if (i % 8 === 0) progress?.((i + 1) / d.photos.length)
  }
  parts.push(']}')
  return new Blob(parts, { type: 'application/json' })
}
export function roster(doc) {
  const q = s => {
    s = String(s ?? '')
    if (/^(?:\s*[=+\-@]|[\t\r\n])/.test(s)) s = "'" + s
    return '"' + s.replaceAll('"', '""') + '"'
  }
  const lines = [
    [
      '文件名',
      '拍摄日期',
      '题材',
      '照片ID',
      '宽',
      '高',
      '选片方式',
      '我的备注',
      '稍后看',
      '文件指纹',
      '拍摄时间',
      '日期来源',
      '修图记录',
    ],
  ]
  for (const p of doc.photos.filter(p => p.chosen)) {
    lines.push([
      p.name,
      p.date,
      p.labels.map(i => ['观鸟', '城市风光', '自然风光', '人文纪实', '食物'][i]).join(' / '),
      desktopId(p),
      p.w,
      p.h,
      p.mark === 'yes' ? '手动' : '推荐',
      p.note || '',
      p.flag ? '是' : '否',
      p.sha || p.id,
      p.time || '',
      p.source || '',
      p.editor || '',
    ])
  }
  return new Blob(['\ufeff', lines.map(row => row.map(q).join(',')).join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  })
}
const num = (v, d = 0, min = 0, max = 1) => (Number.isFinite(v) ? clamp(v, min, max) : d)
const vec = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite)
function bad() {
  throw Error('工程内容不完整或版本不兼容，请选择本网页版保存的 .year.json 文件')
}
function settingsOf(input) {
  if (
    !input ||
    !/^\d{4}$/.test(String(input.year)) ||
    !vec(input.ratio, 2) ||
    input.ratio.some(v => v < 1 || v > 99999) ||
    !vec(input.weights, 5)
  )
    bad()
  let s = defaultSettings(input.year)
  s.target = Math.round(num(input.target, 60, 1, 500))
  s.weights = input.weights.map(x => num(x, 10, 0, 100))
  if (!s.weights.some(x => x > 0)) bad()
  s.edge = Math.round(num(input.edge, 2048, 512, 7680))
  s.ratio = input.ratio
  s.span = num(input.span, 0.84, 0.62, 0.95)
  s.grain = num(input.grain, 18, 0, 36)
  s.deep = !!input.deep
  s.reverse = !!input.reverse
  s.yearOnly = input.yearOnly !== false
  s.folderJpeg = input.folderJpeg !== false
  s.preferEdited = input.preferEdited !== false
  s.quick = input.quick !== false
  if (['auto', 'reference', 'lake', 'forest', 'paper'].includes(input.palette))
    s.palette = input.palette
  if (['spectrum', 'light', 'time'].includes(input.order)) s.order = input.order
  geometry(s)
  return s
}
function unpack(row) {
  if (
    !row ||
    typeof row.id !== 'string' ||
    !/^[a-zA-Z0-9-]{4,100}$/.test(row.id) ||
    !vec(row.lab, 3) ||
    !vec(row.rank, 5) ||
    !Array.isArray(row.labels)
  )
    bad()
  const lab = row.lab.map(x => num(x, 0, -160, 160)),
    w = num(row.w, 1, 1, 200000),
    h = num(row.h, 1, 1, 200000)
  const p = {
    id: row.id,
    w,
    h,
    ar: w / h,
    size: num(row.size, 0, 0, 2 ** 36),
    name: String(row.name || '照片').slice(0, 320),
    lab,
    ...describe(lab),
    quality: num(row.quality),
    date: /^\d{4}-\d\d-\d\d$/.test(row.date) ? row.date : '',
    source: String(row.source || '').slice(0, 16),
    time: /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(row.time) ? row.time : '',
    metaVer: row.metaVer === 2 ? 2 : 0,
    editor: ['LR', 'PS', 'LR+PS'].includes(row.editor) ? row.editor : '',
    labels: [...new Set(row.labels.filter(i => Number.isInteger(i) && i >= 0 && i < 5))],
    rank: row.rank.map(v => num(v)),
    box: vec(row.box, 5) ? row.box.map(x => num(x)) : null,
    ph: vec(row.ph, 2) ? row.ph : null,
    chosen: !!row.chosen,
    flag: !!row.flag,
    mark: ['yes', 'no'].includes(row.mark) ? row.mark : '',
    slot: num(row.slot, -1, -1, 4),
    manual: !!row.manual,
    weak: !!row.weak,
    unknown: !!row.unknown,
    deep: !!row.deep,
    missing: true,
    stored: false,
    group: String(row.group || row.id).slice(0, 100),
    note: String(row.note || '').slice(0, 180),
  }
  if (/^q-[a-f0-9]{64}$/.test(row.sample || '')) p.sample = row.sample
  if (/^q-[a-f0-9]{64}$/.test(row.id) && /^[a-f0-9]{64}$/.test(row.sha || '')) p.sha = row.sha
  let thumb = null
  if (row.preview) {
    if (
      typeof row.preview !== 'string' ||
      !row.preview.startsWith('data:image/jpeg;base64,') ||
      row.preview.length > 1500000
    )
      bad()
    const bin = atob(row.preview.slice(23)),
      bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    if (bytes[0] !== 255 || bytes[1] !== 216) bad()
    thumb = new Blob([bytes], { type: 'image/jpeg' })
  }
  return attach(p, thumb)
}
function restoreFrames(old, d) {
  let picks = d.photos.filter(p => p.chosen)
  if (
    !old ||
    !picks.length ||
    picks.length > 500 ||
    !Array.isArray(old.frames) ||
    old.frames.length !== picks.length
  )
    return null
  let plan = arrange(picks, d.settings),
    ids = new Set(picks.map(p => p.id))
  for (let i = 0; i < plan.frames.length; i++) {
    const f = plan.frames[i],
      o = old.frames[i]
    if (!o || !ids.delete(o.id)) bad()
    // Geometry is recalculated from validated local settings. Only user edits are imported.
    f.id = o.id
    f.fit = !!o.fit
    f.locked = !!o.locked
    f.manual = !!o.manual
    f.crop = { x: num(o.crop?.x, 0.5), y: num(o.crop?.y, 0.5), zoom: num(o.crop?.zoom, 1, 1, 5) }
  }
  // Reuse exact known geometry only if it still partitions the same openings.
  if (
    old.frames.every(
      o =>
        [o.x, o.y, o.w, o.h].every(t => Number.isFinite(t) && t >= 0 && t <= 1) &&
        o.w > 0 &&
        o.h > 0 &&
        o.x + o.w <= 1.000001 &&
        o.y + o.h <= 1.000001
    )
  ) {
    const rects = plan.blocks.concat(plan.fill, old.frames)
    if (
      Math.abs(rects.reduce((s, o) => s + o.w * o.h, 0) - 1) < 1e-6 &&
      rects.every((a, i) =>
        rects
          .slice(0, i)
          .every(
            b =>
              a.x + a.w <= b.x + 1e-8 ||
              b.x + b.w <= a.x + 1e-8 ||
              a.y + a.h <= b.y + 1e-8 ||
              b.y + b.h <= a.y + 1e-8
          )
      )
    ) {
      old.frames.forEach(({ x, y, w, h }, i) => Object.assign(plan.frames[i], { x, y, w, h }))
    }
  }
  return refreshInk(plan, picks, d.settings)
}
export async function fromFile(file, progress) {
  if (file.size > 200 * 1024 * 1024) throw Error('工程文件超过 200 MB，建议分册保存')
  let data
  try {
    data = JSON.parse(await file.text())
  } catch {
    bad()
  }
  if (
    !data ||
    data.version !== 1 ||
    data.format !== 'annual-frames' ||
    !Array.isArray(data.photos) ||
    data.photos.length > 10000
  )
    bad()
  let d = newDoc(settingsOf(data.settings)),
    ids = new Set()
  try {
    for (let i = 0; i < data.photos.length; i++) {
      let p = unpack(data.photos[i])
      d.photos.push(p)
      if (ids.has(p.id)) bad()
      ids.add(p.id)
      if (p.thumb)
        try {
          await keep(d, p)
        } catch {
          d.temp = true
        }
      if (i % 10 === 0) progress?.((i + 1) / data.photos.length)
    }
    d.plan = restoreFrames(data.plan, d)
    d.stage = d.plan && d.photos.every(p => p.thumb) ? 'layout' : 'gallery'
    return d
  } catch (err) {
    release(d)
    await erase(d.id).catch(() => {})
    throw err
  }
}
export function desktopId(p) {
  const id = p.sha || p.id
  return /^[a-f0-9]{64}$/.test(id) ? 'p_' + id.slice(0, 32) : id
}
function table(src) {
  const rows = []
  let row = [],
    cell = '',
    q = false
  const text = src.replace(/^\uFEFF/, '') + '\n'
  for (let j = 0; j < text.length; j++) {
    const c = text[j]
    if (c === '"') {
      if (q && text[j + 1] === '"') {
        cell += '"'
        j++
      } else q = !q
    } else if (!q && c === ',') {
      row.push(cell)
      cell = ''
    } else if (!q && (c === '\n' || c === '\r')) {
      if (row.length || cell) {
        row.push(cell)
        rows.push(row)
      }
      row = []
      cell = ''
    } else cell += c
  }
  if (q || !rows.length) throw Error('无法读取名录')
  const fields = rows.shift()
  return rows.map(r => Object.fromEntries(fields.map((k, i) => [k, r[i]])))
}
export async function rosterChanges(file, doc) {
  if (file.size > 8e6) throw Error('名录过大')
  const text = await file.text()
  const data = /\.json$/i.test(file.name) ? JSON.parse(text) : null
  const rows = data
    ? data.photos.map(p => ({ id: p.photo, note: p.note }))
    : table(text).map(p => ({
        id: p['照片ID'],
        note: p['我的备注']?.replace(/^'(?=\s*[=+@-]|[\t\r\n])/, '') || '',
        flag: p['稍后看'] === '是',
      }))
  if (!rows?.length || rows.some(r => typeof r.id !== 'string'))
    throw Error('请选择包含照片 ID 的选片名录')
  const map = new Map(doc.photos.map(p => [desktopId(p), p])),
    matched = new Map()
  for (const p of doc.photos) map.set(p.id, p)
  let missing = 0
  for (const r of rows) {
    let p = map.get(r.id)
    if (p) matched.set(p.id, r)
    else missing++
  }
  if (!matched.size) throw Error('当前项目中没有匹配的照片。请先添加与名录对应的原片。')
  return { matched, missing }
}
