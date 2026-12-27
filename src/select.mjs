// All scores are ranking signals. They are not probabilities.
export const topics = ['观鸟', '城市风光', '自然风光', '人文纪实', '食物']
export const hints = [
  '飞鸟、林鸟、涉禽',
  '建筑、街景、夜景',
  '山水、林地、海岸',
  '人物、活动、日常',
  '菜品、点心、饮品',
]
export const tones = ['#3b7d9e', '#8474ac', '#4d8b6b', '#b57549', '#c06046']
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const scoreModel = 'tiny8-2026.2'
export function classify(raw, box, attention = 0) {
  if (!raw) return { labels: [], weak: true, rank: [0, 0, 0, 0, 0], unknown: true }
  const start = [0, 4, 7, 11, 15, 19, 24]
  const top = start.slice(0, 6).map((a, i) => Math.max(...raw.slice(a, start[i + 1])))
  const best = Math.max(...top),
    anchor = top.indexOf(best)
  const margin = best - Math.max(...top.filter((_, i) => i !== anchor))
  const rank = top
    .slice(0, 5)
    .map((v, i) =>
      clamp(0.49 + 6.3 * (v - Math.max(...top.filter((_, j) => i !== j))) + 0.94 * (v - 0.31))
    )
  const labels = []
  if (anchor < 5) labels.push(anchor)
  for (let i = 0; i < 5; i++) {
    if (i === anchor) continue
    // A distant bird can be a secondary label. Use a tighter threshold for broad scenery.
    if (
      (top[i] > 0.318 && best - top[i] < [0.016, 0.012, 0.012, 0.015, 0.012][i]) ||
      (i === 0 && top[i] > 0.36 && best - top[i] < 0.025)
    )
      labels.push(i)
  }
  if (box?.[4] >= 0.16) {
    rank[0] = Math.max(rank[0], 0.54 + box[4] * 0.45)
    if (!labels.includes(0)) labels.push(0)
    if (box[4] >= 0.43) labels.sort((a, b) => (a === 0 ? -1 : b === 0 ? 1 : 0))
  }
  const weak =
    (anchor === 5 || margin < 0.012 || best < 0.281 || attention > 0) && !(box?.[4] > 0.38)
  return { labels, weak, rank, unknown: false }
}
export function defaultSettings(year = new Date().getFullYear()) {
  return {
    year: String(year),
    target: 60,
    weights: [30, 20, 20, 20, 10],
    deep: false,
    ratio: [7680, 4206],
    edge: 2048,
    palette: 'auto',
    grain: 18,
    span: 0.84,
    reverse: false,
    order: 'spectrum',
    yearOnly: true,
    folderJpeg: true,
    preferEdited: true,
  }
}
export function allocations(weights, n) {
  const sum = weights.reduce((a, b) => a + b, 0) || 1,
    raw = weights.map(v => (v * n) / sum),
    out = raw.map(Math.floor)
  let r = n - out.reduce((a, b) => a + b, 0)
  const order = out
    .map((_, i) => i)
    .filter(i => weights[i] > 0)
    .sort((a, b) => raw[b] - out[b] - (raw[a] - out[a]))
  for (let j = 0; j < r && order.length; j++) out[order[j % order.length]]++
  return out
}
export function crossYear(p, s) {
  return !!p.date && p.date.slice(0, 4) !== String(s.year)
}
export function eligible(p, s) {
  return p.labels.some(i => s.weights[i] > 0) && !(s.yearOnly && crossYear(p, s))
}
export function attention(p, s) {
  return p.weak || p.quality < 0.27 || (s.yearOnly && crossYear(p, s)) || p.unknown
}
function hamming(a, b) {
  let v = (a ^ b) >>> 0
  v -= (v >>> 1) & 0x55555555
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333)
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24
}
export function similar(p, q) {
  if (!p.ph || !q.ph || Math.abs(Math.log(p.ar / q.ar)) > 0.19) return false
  const d = hamming(p.ph[0], q.ph[0]) + hamming(p.ph[1], q.ph[1])
  if (d > 7) return false
  const [l, a, b] = p.lab,
    [x, y, z] = q.lab
  return Math.hypot((l - x) * 0.6, a - y, b - z) < 11 && (d <= 3 || (p.date && p.date === q.date))
}
export function groupFor(p, others) {
  for (let i = others.length - 1; i >= 0; i--) {
    let q = others[i]
    if (similar(p, q)) return q.group || q.id
  }
  return p.id
}
// Greedy, scarce categories first. Explicit keeps/rejects are sticky and never silently overridden.
export function recommend(all, s, { any = false } = {}) {
  const requested = allocations(s.weights, s.target),
    used = [0, 0, 0, 0, 0],
    groups = new Set(),
    dates = new Map(),
    bands = new Map()
  const photos = all.filter(
    p => p.mark !== 'no' && p.mark !== 'yes' && !(s.yearOnly && crossYear(p, s))
  )
  const want = new Set(),
    why = new Map()
  const pools = used.map((_, i) => (s.weights[i] ? photos.filter(p => p.labels.includes(i)) : []))
  const assign = (p, i) => {
    want.add(p.id)
    groups.add(p.group || p.id)
    why.set(p.id, i)
    if (i >= 0) used[i]++
    if (p.date) dates.set(p.date, (dates.get(p.date) || 0) + 1)
    bands.set(p.band, (bands.get(p.band) || 0) + 1)
  }
  for (const p of all.filter(p => p.mark === 'yes')) {
    const idx = p.labels
      .filter(i => s.weights[i])
      .sort(
        (i, j) =>
          (requested[j] - used[j]) / Math.max(pools[j].length, 1) -
          (requested[i] - used[i]) / Math.max(pools[i].length, 1)
      )[0]
    assign(p, idx ?? -1)
  }
  function pick(pool, i) {
    let best = null,
      val = -Infinity
    for (const p of pool) {
      if (want.has(p.id) || groups.has(p.group || p.id)) continue
      const conf = i >= 0 ? p.rank[i] || 0.44 : Math.max(...p.rank)
      // This is a preference among eligible shots at the same selection stage.
      // The largest possible difference in the secondary score is below 1.5.
      const edited = s.preferEdited !== false && !!p.editor
      const gain =
        (edited ? 1.5 : 0) +
        (p.quality || 0) * 0.46 +
        conf * 0.3 +
        (p.manual ? 0.12 : 0) +
        (p.box && i === 0 ? 0.075 : 0) +
        0.125 / (1 + (dates.get(p.date) || 0)) +
        0.098 / (1 + (bands.get(p.band) || 0)) -
        (p.weak ? 0.2 : 0)
      if (gain > val) {
        best = p
        val = gain
      }
    }
    if (best) assign(best, i)
    return !!best
  }
  const order = pools
    .map((_, i) => i)
    .filter(i => s.weights[i] > 0)
    .sort(
      (a, b) =>
        pools[a].length / Math.max(requested[a], 1) - pools[b].length / Math.max(requested[b], 1)
    )
  for (const i of order) {
    const clear = pools[i].filter(
      p => !attention(p, s) || p.manual || (i === 0 && p.box?.[4] > 0.36)
    )
    while (want.size < s.target && used[i] < requested[i] && pick(clear, i)) {}
  }
  if (any) {
    const rest = photos.filter(p => p.labels.some(i => s.weights[i]) || p.unknown)
    while (want.size < s.target && pick(rest, -1)) {}
  }
  for (const p of all) {
    p.chosen = want.has(p.id)
    p.slot = why.get(p.id) ?? -1
  }
  return { used, requested, count: want.size }
}
export function reasons(p, s) {
  let a = []
  if (p.mark === 'yes') a.push('手动保留')
  if (p.mark === 'no') a.push('手动排除')
  if (p.unknown) a.push('尚未识别')
  else if (p.manual) a.push('手动标签')
  else if (p.weak) a.push('题材不确定')
  if (p.editor) a.push(p.editor + ' 修图记录')
  if (p.box) a.push('已定位鸟类')
  if (p.quality < 0.27) a.push('建议检查细节')
  if (crossYear(p, s)) a.push('年份不同')
  if (!p.date) a.push('日期未知')
  if (p.missing) a.push('需要原片')
  return a
}
