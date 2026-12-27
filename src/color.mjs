import { compareShots } from './time.mjs'
import { clamp } from './select.mjs'
export const fixed = {
  reference: ['#465D9B', '#BAC57C', '#FC8B00'],
  forest: ['#44748B', '#6A988C', '#A9BB8B', '#D6CD89', '#D6974F'],
  lake: ['#314D78', '#5393B0', '#A6C9C1', '#DBC697', '#C47A52'],
  paper: ['#DDD9CC', '#F4EED7', '#DFD6BE'],
}
export const bands = ['紫蓝', '天蓝', '青碧', '林绿', '黄绿', '金黄', '暖棕', '绯红', '中性']
const linear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gamma = x => clamp(x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)
const f = x => (x > 0.008856 ? Math.cbrt(x) : x * 7.787 + 16 / 116)
const inv = x => (x > 0.206897 ? x ** 3 : (x - 16 / 116) / 7.787)
export function labOf(r, g, b) {
  r = linear(r / 255)
  g = linear(g / 255)
  b = linear(b / 255)
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047),
    y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b),
    z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
export function hexOf([l, a, b]) {
  const fy = (l + 16) / 116,
    x = 0.95047 * inv(fy + a / 500),
    y = inv(fy),
    z = 1.08883 * inv(fy - b / 200)
  return (
    '#' +
    [
      3.2404542 * x - 1.5371385 * y - 0.4985314 * z,
      -0.969266 * x + 1.8760108 * y + 0.041556 * z,
      0.0556434 * x - 0.2040259 * y + 1.0572252 * z,
    ]
      .map(v =>
        Math.round(gamma(v) * 255)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  )
}
export function describe(lab) {
  const [L, a, b] = lab,
    c = Math.hypot(a, b)
  let hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
  if (hue > 330) hue -= 360
  const band = c < 6 ? 8 : [284, 219, 168, 122, 98, 71, 35].filter(v => hue < v).length
  const s = Math.min(c / 13, 1),
    neutral = 0.38 + 0.18 * Math.tanh(b / 4) + 0.09 * Math.tanh(a / 4)
  return {
    band,
    axis: clamp((305 - hue) / 289) * s + (1 - s) * neutral + 0.018 * (L / 100 - 0.5),
    color: hexOf(lab),
  }
}
export function coords(items, settings) {
  const v = items.map(p =>
    settings.order === 'light' ? p.lab[0] / 100 : settings.order === 'time' ? 0 : p.axis
  )
  const order = items
    .map((_, i) => i)
    .sort((a, b) => (settings.order === 'time' ? compareShots(items[a], items[b]) : v[a] - v[b]))
  const low = Math.min(...v),
    high = Math.max(...v),
    targets = []
  order.forEach((idx, i) => {
    let t = (i + 0.5) / items.length
    if (high - low > 0.04) t = 0.81 * t + (0.19 * (v[idx] - low)) / (high - low)
    targets[idx] = settings.reverse ? 1 - t : t
  })
  return targets
}
export function palette(items, settings, pos) {
  const custom = fixed[settings.palette]
  if (custom) return settings.reverse ? [...custom].reverse() : [...custom]
  if (!items.length) return fixed.reference
  if (!pos) pos = coords(items, settings)
  const colors = []
  for (let i = 0; i < 5; i++) {
    const end = i === 0 || i === 4
    const weights = items.map(
      ({ lab: [, a, b] }, k) =>
        Math.exp(-0.5 * ((pos[k] - (0.065 + i * 0.2175)) / (end ? 0.077 : 0.119)) ** 2) *
        (0.1 + clamp(Math.hypot(a, b) / 25, 0.05, 1) ** 1.45)
    )
    function mean(w) {
      let sum = w.reduce((a, b) => a + b, 0)
      return [0, 1, 2].map(j => items.reduce((s, p, k) => s + w[k] * p.lab[j], 0) / sum)
    }
    const [l0, a0, b0] = mean(weights)
    let [L, a, b] = mean(
      weights.map((v, k) => {
        let t = items[k].lab
        return v / (1 + (Math.hypot(0.25 * (t[0] - l0), t[1] - a0, t[2] - b0) / 24) ** 2)
      })
    )
    const c = Math.hypot(a, b),
      balance = Math.min(1, c / 16)
    L = clamp([43, 61, 73, 76, 71][settings.reverse ? 4 - i : i] + 0.23 * (L - 51), 43, 84)
    if (c > 0.01) {
      const goal = Math.min(54, c * 1.14 + 12 * Math.min(1, c / 8))
      a *= goal / c
      b *= goal / c
    }
    if (end && b < -3) {
      let sky = balance * Math.min(1, -b / 28)
      L -= 4.6 * sky
      a += 15.4 * sky
      b += 2.1 * sky
    } else if (end && b > 4 && a > -7) {
      a += 16 * balance
      b += 18 * balance
    }
    colors.push([L, a, b])
  }
  const out = colors.map((c, i) =>
    i && i < 4 ? c.map((x, k) => 0.72 * x + 0.14 * (colors[i - 1][k] + colors[i + 1][k])) : c
  )
  const [a, b] = settings.reverse ? [4, 3] : [0, 1],
    jump = out[b][2] - out[a][2]
  if (out[a][2] < -9 && jump > 24) {
    const k = Math.min(0.27, (jump - 24) / 88)
    for (let j = 1; j < 3; j++) out[b][j] = (1 - k) * out[b][j] + k * out[a][j]
  }
  return out.map(hexOf)
}
// Background, local detail, exposure and a difference hash from a 64 x 64 proxy.
export function stats(data, box, w = 64) {
  const gray = new Float32Array(w * w),
    acc = [0, 0, 0],
    white = [0, 0, 0]
  let ws = 0,
    clip = 0,
    mean = 0,
    best = 0,
    total = 0,
    n = 0,
    lit = 0
  for (let i = 0; i < gray.length; i++) {
    const x = ((i % w) + 0.5) / w,
      y = (Math.floor(i / w) + 0.5) / w,
      r = data[i * 4],
      g = data[i * 4 + 1],
      b = data[i * 4 + 2]
    const t = (gray[i] = 0.299 * r + 0.587 * g + 0.114 * b)
    if (t < 6 || t > 250) clip++
    mean += t
    const off = box && x > box[0] && y > box[1] && x < box[2] && y < box[3]
    const k =
      (off ? 0.25 : 1) *
      (0.62 + Math.min(1, (Math.max(r, g, b) - Math.min(r, g, b)) / 74)) *
      (t < 12 || t > 243 ? 0.35 : 1)
    ws += k
    acc[0] += k * r
    acc[1] += k * g
    acc[2] += k * b
  }
  for (let y = 1; y < w - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x,
        v = Math.abs(4 * gray[i] - gray[i + 1] - gray[i - 1] - gray[i + w] - gray[i - w])
      const ok = box
        ? x / w > box[0] && y / w > box[1] && x / w < box[2] && y / w < box[3]
        : x > 10 && y > 10 && x < w - 10 && y < w - 10
      total += v
      if (ok) {
        n++
        best += v
        lit += gray[i]
      }
    }
  const lab = labOf(...acc.map(d => d / ws)),
    ph = [0, 0]
  mean /= w * w
  const avg = (x, y) => {
    let s = 0
    for (let a = 0; a < 5; a++) for (let b = 0; b < 6; b++) s += gray[(y * 8 + b) * w + 7 * x + a]
    return s / 30
  }
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) if (avg(x, y) < avg(x + 1, y)) ph[y >> 2] |= 1 << (x + 8 * (y % 4))
  const focus = (0.7 * best) / Math.max(1, n) + (0.3 * total) / (w * w)
  const light = box && n ? (0.7 * lit) / n + 0.3 * mean : mean
  const quality = clamp(
    0.59 * clamp(Math.log1p(focus) / 3.94) +
      0.32 * clamp(1 - Math.abs(light - 125) / 122) +
      0.09 -
      (0.31 * clip) / (w * w)
  )
  return { lab, ...describe(lab), ph, quality }
}
