// Keep the camera's wall clock. UTC conversion changes the local capture day near midnight.
export const META = 2
const pad = n => String(n).padStart(2, '0')
function makeDate(y, m, d) {
  const date = y + '-' + pad(m) + '-' + pad(d)
  const instant = new Date(date + 'T12:00:00Z')
  if (!Number.isFinite(+instant) || instant.toISOString().slice(0, 10) !== date) return ''
  return date
}
const nil = () => ({ date: '', time: '', source: '未标日期' })
function clock(text, compact) {
  const r =
    text.match(/^[T _-]+([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?(?!\d)/i) ||
    (compact && text.match(/^[T _-]?([01]\d|2[0-3])([0-5]\d)([0-5]\d)(?!\d)/))
  return r ? r[1] + ':' + r[2] + (r[3] ? ':' + r[3] : '') : ''
}
export function stamp(value, source = '相机') {
  const text = String(value || '')
    .trim()
    .slice(0, 480)
  const re =
    /(?:^|[^\d])((?:19|20)\d\d)(?:[年_.:\/\s-](\d{1,2})[月_.:\/\s-](\d{1,2})日?(?!\d)|(\d{2})(\d{2})(?=\d{6}(?!\d)|\D|$))/g
  for (const r of text.matchAll(re)) {
    const date = makeDate(r[1], r[2] || r[4], r[3] || r[5])
    if (date) {
      const after = text.slice(r.index + r[0].length)
      return {
        date,
        time: source === '文件夹' ? '' : clock(after, !!r[4] || source === '文件名'),
        source,
      }
    }
  }
  return null
}
export function fallback(name, rel, year) {
  const parts = String(rel || '')
    .split(/[\\/]+/)
    .slice(0, -1)
    .filter(Boolean)
    .slice(-24)
  const filename = stamp(name, '文件名')
  let dated
  for (let i = parts.length - 1; i >= 0 && !dated; i--) {
    dated = stamp(parts[i], '文件夹')
    if (!dated && i >= 2 && /^(19|20)\d\d$/.test(parts[i - 2]))
      dated = stamp(parts.slice(i - 2, i + 1).join('/'), '文件夹')
    if (dated) break
    const md = parts[i].match(/^(\d{1,2})[月._-](\d{1,2})(?:日|$|[ -]|[^\d._-])/)
    const anchor = parts
      .slice(0, i)
      .reverse()
      .find(v => /^(19|20)\d\d$/.test(v))
    if (md && anchor) {
      const date = makeDate(anchor, md[1], md[2])
      if (date) dated = { date, time: '', source: '文件夹' }
    }
  }
  if (dated) return filename?.date === dated.date && filename.time ? filename : dated
  if (filename) return filename
  // Without a year-bearing parent, only infer a year from a clear month/day date, not a camera sequence.
  if (/^(19|20)\d\d$/.test(year)) {
    for (const part of parts.slice(-2).reverse()) {
      const md = part.match(/^(\d{1,2})[月.](\d{1,2})(?:日|$|[ -]|[^\d._-])/)
      if (md) {
        const date = makeDate(year, md[1], md[2])
        if (date) return { date, time: '', source: '文件夹推定' }
      }
    }
  }
  return nil()
}
export function mergeMeta(p, row) {
  const trust = s => ({ 相机: 6, EXIF: 5, XMP: 5, 文件夹: 4, 文件名: 3, 文件夹推定: 2 })[s] || 0
  if (
    row.date &&
    (!p.date ||
      trust(row.source) > trust(p.source) ||
      (trust(row.source) === trust(p.source) && (!p.time || row.time)) ||
      (row.date === p.date && row.time && !p.time))
  ) {
    p.date = row.date
    p.time = row.time || ''
    p.source = row.source
  }
  if (!p.date && !p.source) p.source = '未标日期'
  if (row.metaVer === META) {
    p.metaVer = META
    p.editor = row.editor || p.editor || ''
  }
  return p
}
const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })
export function compareShots(a, b) {
  const da = (a.date || '9999') + (a.time || '25:00'),
    db = (b.date || '9999') + (b.time || '25:00')
  return da < db ? -1 : da > db ? 1 : collator.compare(a.name, b.name)
}

// JPEG APP1 only. Never search raw image pixels, IPTC captions, or namespaces for editor names.
function xmpPackets(a) {
  if (!a || a[0] !== 255 || a[1] !== 216) return []
  const out = [],
    decode = new TextDecoder('utf-8')
  for (let pos = 2; pos + 4 < a.length; ) {
    if (a[pos++] !== 255) break
    while (pos < a.length && a[pos] === 255) pos++
    const marker = a[pos++]
    if (marker === 0xda || marker === 0xd9 || pos + 2 > a.length) break
    if (marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue
    const n = 256 * a[pos] + a[pos + 1]
    if (n < 2 || pos + n > a.length) break
    if (marker === 0xe1 && a[pos + 2] !== 69) {
      const head = decode.decode(a.subarray(pos + 2, Math.min(pos + n, pos + 46)))
      if (
        /^http:\/\/ns\.adobe\.com\/(?:xap\/1\.0|xmp\/extension)\/\x00|^<(?:\?xpacket|x:xmpmeta)/i.test(
          head
        )
      ) {
        out.push(decode.decode(a.subarray(pos + 2, pos + n)))
      }
    }
    pos += n
  }
  return out
}
export function editorOf(items) {
  let ps = false,
    lr = false
  for (const value of items) {
    const v = String(value || '').slice(0, 360)
    if (/\blightroom\b/i.test(v)) lr = true
    if (/\bphotoshop\b/i.test(v.replace(/\bphotoshop\s+lightroom\b/ig, ''))) ps = true
  }
  return ps && lr ? 'LR+PS' : ps ? 'PS' : lr ? 'LR' : ''
}
function fields(packets) {
  const tools = [],
    original = [],
    created = []
  const field =
    /(?:\s|<)(xmp:CreatorTool|tiff:Software|stEvt:softwareAgent|exif:DateTimeOriginal|photoshop:DateCreated|xmp:CreateDate|exif:DateTimeDigitized)(?:\s*=\s*["']([^"'<>]{1,360})["']|\s*>([^<]{1,360})<)/gi
  for (const packet of packets)
    for (const r of packet.matchAll(field)) {
      const v = r[2] || r[3]
      if (/(Tool|Software|Agent)$/i.test(r[1])) tools.push(v)
      else if (/(DateTimeOriginal|DateCreated)$/i.test(r[1])) original.push(v)
      else created.push(v)
    }
  return { tools, original, created }
}
export async function readMetadata(file, rel = '', year, parser, header) {
  const path = rel || file?.webkitRelativePath || ''
  let ex = null,
    packets = []
  if (!file) return fallback('', path, year)
  // The ordinary JPEG markers fit in the first 256 KiB. Read once per file;
  // exifr's own file reader handles container formats and unusual marker orders.
  const opts = { reviveValues: false, translateValues: false, gps: false, xmp: false }
  try {
    if (/^image\/jpe?g$/i.test(file.type) || /\.(jpe?g|jfif|jpe)$/i.test(file.name)) {
      const head = header || (await file.slice(0, 262144).arrayBuffer())
      packets = xmpPackets(new Uint8Array(head))
      try {
        ex = await parser.parse(head, opts)
      } catch {}
      if (!ex && file.size > head.byteLength) ex = await parser.parse(file, opts)
    } else ex = await parser.parse(file, opts)
  } catch {}
  const xmp = fields(packets),
    first = xs => xs.map(v => stamp(v, 'XMP')).find(Boolean)
  const shot =
    stamp(ex?.DateTimeOriginal) ||
    first(xmp.original) ||
    stamp(ex?.CreateDate, 'EXIF') ||
    first(xmp.created) ||
    fallback(file.name, path, year)
  const editor = editorOf([ex?.Software, ...xmp.tools])
  // Do not retain raw EXIF/XMP, location or names of people/software accounts.
  return { ...shot, editor, metaVer: META }
}

export const monthTitle = date =>
  date && date !== '?' ? date.slice(0, 4) + ' 年 ' + Number(date.slice(5, 7)) + ' 月' : '未标日期'
export const dateTitle = date =>
  date ? monthTitle(date) + ' ' + Number(date.slice(8)) + ' 日' : '未标日期'
const minutes = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
function insert(m, k) {
  m.set(k, (m.get(k) || 0) + 1)
}
// Build a complete index before limiting preview thumbnails. Late months must always be reachable.
export function calendar(list, month = '', day = '') {
  const months = new Map(),
    days = new Map(),
    items = []
  let timed = 0
  for (const p of list) {
    const key = p.date ? p.date.slice(0, 7) : '?'
    insert(months, key)
    if (month && key !== month) continue
    if (p.date) insert(days, p.date)
    if (day && p.date !== day) continue
    if (p.time) timed++
    items.push(p)
  }
  return { months, days, items, timed }
}
export function timeGroups(sorted, mode = 'day') {
  const groups = []
  let current = null,
    prev = null
  for (const p of sorted) {
    const section = mode === 'month' ? monthTitle(p.date) : dateTitle(p.date)
    const bySession = mode === 'session' && p.date
    const gap =
      bySession &&
      prev &&
      (!prev.time !== !p.time ||
        (p.time && prev.time && minutes(p.time) - minutes(prev.time) >= 90))
    if (!current || section !== current.title || gap) {
      current = {
        key: section + (bySession ? '-' + (p.time || 'missing') : ''),
        title: section,
        rows: [],
        session: !!bySession,
      }
      groups.push(current)
    }
    if (p.time) {
      if (!current.first) current.first = p.time.slice(0, 5)
      current.last = p.time.slice(0, 5)
    }
    current.rows.push(p)
    prev = p
  }
  for (const g of groups) {
    g.range =
      mode === 'month'
        ? ''
        : g.first
          ? g.first + (g.last !== g.first ? '–' + g.last : '')
          : g.session
            ? '时刻未知'
            : ''
    g.picked = g.rows.filter(p => p.chosen).length
  }
  return groups
}
