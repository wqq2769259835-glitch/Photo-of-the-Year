import { clamp } from './select.mjs'
import { coords, palette } from './color.mjs'
// Ratios of the desktop inlay design, in normalized canvas units.
const GLYPHS = [
  '111101101101111',
  '110010010010111',
  '111001111100111',
  '111001111001111',
  '101101111001001',
  '111100111001111',
  '111100111101111',
  '111001001001001',
  '111101111101111',
  '111101111001111',
]
function runs(bits, xs, ys, ink) {
  let active = new Map(),
    out = []
  for (let j = 0; j < 5; j++) {
    let cur = new Map(),
      i = 0
    while (i < 3) {
      if (bits[3 * j + i] !== ink) {
        i++
        continue
      }
      let a = i
      while (i < 3 && bits[3 * j + i] === ink) i++
      const id = a * 5 + i
      let r = active.get(id)
      if (!r) {
        r = { x: xs[a], y: ys[j], w: xs[i] - xs[a], h: 0 }
        out.push(r)
      }
      r.h = ys[j + 1] - r.y
      cur.set(id, r)
    }
    active = cur
  }
  return out
}
export function geometry(s) {
  if (!/^\d{4}$/.test(s.year)) throw Error('请输入四位年份')
  const ratio = s.ratio[0] / s.ratio[1]
  if (!(ratio >= 0.2 && ratio <= 5)) throw Error('宽高比请设在 1∶5 到 5∶1 之间')
  const width = clamp(s.span || 0.84, 0.62, 0.95)
  const height = clamp(
    ((1733 / 4206) * (ratio / (7680 / 4206)) ** 0.85 * width) / 0.84,
    0.106,
    0.63
  )
  const span = (width * 6452) / (0.84 * 7680)
  const y0 = ((1 - height) * 1236) / 2473,
    y1 = y0 + height,
    x0 = (1 - span) / 2
  const sw = Math.sqrt((((span * 329) / 6452) * ratio * height * 329) / 1733)
  const sy = clamp(sw / height, 0.115, 0.244) * height,
    bottom = (sy * 336) / 329,
    h = (height - 2 * sy - bottom) / 739
  const ys = [y0, y0 + sy, y0 + sy + h * 369, y0 + 2 * sy + h * 369, y1 - bottom, y1]
  const bounds = [
    [0, 1190],
    [1755, 2942],
    [3507, 4697],
    [5262, 6452],
  ]
  let blocks = [],
    spaces = [{ x: 0, y: 0, w: 1, h: y0, zone: 'top', band: true }],
    prev = 0
  Array.from(s.year).forEach((ch, j) => {
    let [a, b] = bounds[j],
      x = x0 + (span * a) / 6452,
      end = x0 + (span * b) / 6452,
      w = end - x
    spaces.push({ x: prev, y: y0, w: x - prev, h: height, zone: 'g' + j })
    prev = end
    const sx = clamp(sw / (w * ratio), 0.175, 0.352) * w
    const xs =
      ch === '1' ? [x, (x + end - sx) / 2, (x + end + sx) / 2, end] : [x, x + sx, end - sx, end]
    blocks.push(...runs(GLYPHS[Number(ch)], xs, ys, '1'))
    runs(GLYPHS[Number(ch)], xs, ys, '0').forEach((r, k) =>
      spaces.push({ ...r, zone: 'd' + j + '.' + k })
    )
  })
  spaces.push(
    { x: prev, y: y0, w: 1 - prev, h: height, zone: 'g4' },
    { x: 0, y: y1, w: 1, h: 1 - y1, zone: 'bottom', band: true }
  )
  return { blocks, spaces, span, height, ratio }
}
// Hungarian minimum-cost assignment. One photo per destination, including irregular counters.
export function match(cost, n) {
  const u = new Float64Array(n + 1),
    v = u.slice(),
    min = u.slice()
  const p = new Int32Array(n + 1),
    way = p.slice(),
    used = new Uint8Array(n + 1)
  for (let i = 1; i <= n; i++) {
    p[0] = i
    let j0 = 0
    min.fill(Infinity)
    used.fill(0)
    do {
      used[j0] = 1
      let i0 = p[j0],
        delta = Infinity,
        j1 = 0,
        k = (i0 - 1) * n
      for (let j = 1; j <= n; j++)
        if (!used[j]) {
          let next = cost[k + j - 1] - u[i0] - v[j]
          if (next < min[j]) {
            min[j] = next
            way[j] = j0
          }
          if (min[j] < delta) {
            delta = min[j]
            j1 = j
          }
        }
      if (!Number.isFinite(delta)) throw Error('照片尺寸或位置无效，请重新排版')
      for (let j = 0; j <= n; j++)
        if (used[j]) {
          u[p[j]] += delta
          v[j] -= delta
        } else min[j] -= delta
      j0 = j1
    } while (p[j0])
    do {
      let j1 = way[j0]
      p[j0] = p[j1]
      j0 = j1
    } while (j0)
  }
  return Array.from(p.slice(1), i => i - 1)
}
function divide(spaces, n, ratio, typical, bias, shift) {
  let areas = spaces.map(o => o.w * o.h * (o.band ? 1 : bias)),
    area = areas.reduce((a, b) => a + b, 0)
  const counts = areas.map(() => 1)
  function penalty(i, m) {
    const o = spaces[i],
      goal = (areas[i] / area) * n
    const ar = (o.w * ratio) / o.h,
      shape = ar < 0.86 && !o.band ? ar * m : ar / m
    return (
      (m - goal) ** 2 / Math.max(0.4, goal) +
      Math.min(2.5, Math.abs(Math.log(shape / typical))) ** 2 * (o.band ? 0.06 : 0.47)
    )
  }
  const delta = counts.map((_, i) => penalty(i, 2) - penalty(i, 1))
  for (let k = spaces.length; k < n; k++) {
    const i = delta.indexOf(Math.min(...delta))
    counts[i]++
    delta[i] = penalty(i, counts[i] + 1) - penalty(i, counts[i])
  }
  let frames = []
  spaces.forEach(({ x, y, w, h, zone, band }, i) => {
    let ar = (w * ratio) / h,
      column = !band && ar < 0.86,
      m = counts[i]
    const lines = clamp(
      Math.round(Math.sqrt(m * (column ? ar / typical : typical / ar)) + (band ? shift : 0)),
      1,
      m
    )
    for (let j = 0; j < lines; j++) {
      let count = Math.round(((j + 1) * m) / lines) - Math.round((j * m) / lines)
      for (let k = 0; k < count; k++) {
        const r = column
          ? { x: x + (w * j) / lines, y: y + (h * k) / count, w: w / lines, h: h / count }
          : { x: x + (w * k) / count, y: y + (h * j) / lines, w: w / count, h: h / lines }
        frames.push({ ...r, zone, line: zone + '/' + j, column })
      }
    }
  })
  return frames
}
export const focus = p =>
  p.box
    ? { x: (p.box[0] + p.box[2]) / 2, y: (p.box[1] + p.box[3]) / 2, zoom: 1 }
    : { x: 0.5, y: 0.5, zoom: 1 }
export function cropFor(f, p, ratio) {
  const c = f.crop || focus(p)
  const z = clamp(c.zoom || 1, 1, 5),
    factor = (f.w * ratio) / f.h / p.ar
  const w = Math.min(1, factor) / z,
    h = Math.min(1, 1 / factor) / z
  return { x: clamp(c.x - w / 2, 0, 1 - w), y: clamp(c.y - h / 2, 0, 1 - h), w, h }
}
export function risk(f, p, ratio) {
  if (f.fit) return false
  let { x, y, w, h } = cropFor(f, p, ratio)
  if (p.box) {
    const [x1, y1, x2, y2] = p.box
    return x1 < x - 0.006 || x2 > x + w + 0.006 || y1 < y - 0.006 || y2 > y + h + 0.006
  }
  return w * h < 0.53
}
function refit(frames, map) {
  const rows = new Map()
  for (const f of frames) {
    if (!rows.has(f.line)) rows.set(f.line, [])
    rows.get(f.line).push(f)
  }
  for (const row of rows.values()) {
    const [k, l] = row[0].column ? ['y', 'h'] : ['x', 'w'],
      start = row[0][k],
      total = row.reduce((s, f) => s + f[l], 0)
    const weights = row.map(f => map.get(f.id).ar ** (f.column ? -1 : 1)),
      mean = weights.reduce((s, t) => s + t, 0) / weights.length
    let a = weights.map(t => clamp(t / mean, 0.43, 1.84) ** 0.91),
      sum = a.reduce((s, t) => s + t, 0),
      acc = 0
    row.forEach((f, i) => {
      f[k] = start + (total * acc) / sum
      f[l] = (total * a[i]) / sum
      acc += a[i]
    })
  }
}
export function refreshInk(plan, photos, s) {
  const map = new Map(photos.map(p => [p.id, p]))
  plan.colors = palette(
    plan.frames.map(f => map.get(f.id)),
    s,
    plan.frames.map(f => f.x + 0.5 * f.w)
  )
  return plan
}
export function arrange(items, s, old = null) {
  const n = items.length
  if (!n || n > 500) throw Error('每张拼图请选择 1 至 500 张照片')
  const g = geometry(s),
    { ratio } = g,
    targets = coords(items, s)
  const map = new Map(items.map(p => [p.id, p]))
  if (map.size !== n) throw Error('选片里有重复项目')
  let spaces = g.spaces.slice(),
    fill = []
  if (spaces.length > n) {
    const byArea = spaces.slice().sort((a, b) => b.w * b.h - a.w * a.h)
    spaces = byArea.slice(0, n)
    fill = byArea.slice(n)
  }
  const prev = new Map((old?.frames || []).map(f => [f.id, f]))
  const typical = Math.exp(items.reduce((sum, p) => sum + Math.log(clamp(p.ar, 0.48, 2.5)), 0) / n)
  let best = Infinity,
    chosen = null
  const variants =
    n <= spaces.length
      ? [[1, 0]]
      : n > 270
        ? [
            [1, 0],
            [0.8, -0.35],
          ]
        : [
            [1, 0],
            [0.78, -0.39],
            [1.32, 0.37],
          ]
  for (const [bias, shift] of variants) {
    const frames = divide(spaces, n, ratio, typical, bias, shift)
    const cost = new Float64Array(n * n)
    for (let i = 0; i < n; i++) {
      const p = items[i],
        prevF = prev.get(p.id),
        box = p.box
      for (let j = 0; j < n; j++) {
        const f = frames[j],
          X = f.x + f.w / 2,
          Y = f.y + f.h / 2,
          d = Math.abs(X - targets[i])
        const r = (f.w * ratio) / f.h / p.ar,
          loss = 1 - Math.min(r, 1 / r)
        const cut = box
          ? Math.max(
              0,
              Math.min(1, (box[2] - box[0]) * 1.07) - r,
              Math.min(1, (box[3] - box[1]) * 1.07) - 1 / r
            )
          : 0
        const lock = prevF?.locked
          ? 1e4 *
            ((X - prevF.x - prevF.w * 0.5) ** 2 +
              (Y - prevF.y - prevF.h * 0.5) ** 2 +
              (f.zone === prevF.zone ? 0 : 0.4))
          : 0
        cost[i * n + j] =
          1.8 * (1.3 * d + 4 * d * d) +
          1.1 * (0.75 * loss + 1.7 * loss * loss) +
          7.3 * cut +
          0.09 * (p.lab[0] / 100 - 0.36 - 0.28 * Y) ** 2 +
          lock
      }
    }
    const pair = match(cost, n)
    for (let j = 0; j < n; j++) {
      let f = frames[j],
        p = items[pair[j]],
        before = prev.get(p.id)
      f.id = p.id
      f.crop = before?.crop ? { ...before.crop } : focus(p)
      f.locked = !!before?.locked
      f.manual = !!before?.manual
      f.fit = f.manual ? !!before.fit : false
    }
    refit(frames, map)
    let val = 0
    frames.forEach((f, j) => {
      const i = pair[j],
        p = items[i],
        m = (f.w * ratio) / f.h / p.ar,
        loss = 1 - Math.min(m, 1 / m),
        d = Math.abs(f.x + f.w * 0.5 - targets[i])
      val += 0.85 * loss + 1.45 * loss * loss + d + d * d + (loss > 0.39 ? 0.38 : 0)
      if (!f.manual && (loss > 0.54 || (p.box && risk(f, p, ratio)))) {
        f.fit = true
        val += 0.52
      }
    })
    if (val < best) {
      best = val
      chosen = frames
    }
  }
  return refreshInk({ ...g, fill, frames: chosen }, items, s)
}
export function swap(plan, i, j, photos, s) {
  let a = plan.frames[i],
    b = plan.frames[j]
  if (!a || !b || i === j) return plan
  if (a.locked || b.locked) throw Error('请先解锁照片再交换位置')
  for (const k of ['id', 'crop', 'manual', 'fit']) [a[k], b[k]] = [b[k], a[k]]
  for (const f of [a, b])
    if (!f.manual) {
      let p = photos.find(p => p.id === f.id)
      f.fit = risk(f, p, plan.ratio)
    }
  return refreshInk(plan, photos, s)
}
