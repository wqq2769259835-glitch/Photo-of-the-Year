import { clamp } from './select.mjs'
import { cropFor } from './layout.mjs'
import { bitmap, dispose, decode, url, openImage, toBlob, pause } from './media.mjs'
const round = x => Math.floor(x + 0.50000001)
export function dimensions(s, edge = s.edge) {
  const a = s.ratio[0] / s.ratio[1]
  return a >= 1 ? [edge, Math.max(1, round(edge / a))] : [Math.max(1, round(edge * a)), edge]
}
export function verify(plan, photos) {
  let pool = new Set(photos.filter(p => p.chosen).map(p => p.id))
  if (
    !plan ||
    !pool.size ||
    plan.frames.length !== pool.size ||
    plan.frames.some(f => !pool.delete(f.id))
  )
    throw Error('选片有变化，请重新排版')
}
export function drawOne(ctx, img, f, p, r, x, y, w, h) {
  if (f.fit) {
    // Edge extension from a tiny representation prevents black bars without cropping the bird.
    const [sm, sg] = bitmap(14, 14)
    sg.drawImage(img, 0, 0, 14, 14)
    ctx.drawImage(sm, x, y, w, h)
    dispose(sm)
    const k = Math.min(w / img.naturalWidth, h / img.naturalHeight)
    const dw = Math.max(1, round(k * img.naturalWidth)),
      dh = Math.max(1, round(k * img.naturalHeight))
    ctx.drawImage(img, x + round((w - dw) / 2), y + round((h - dh) / 2), dw, dh)
  } else {
    const b = cropFor(f, p, r)
    const iw = img.naturalWidth,
      ih = img.naturalHeight
    ctx.drawImage(
      img,
      b.x * iw,
      b.y * ih,
      Math.min(iw - b.x * iw, b.w * iw),
      Math.min(ih - b.y * ih, b.h * ih),
      x,
      y,
      w,
      h
    )
  }
}
function pix(f, W, H) {
  const x = round(f.x * W),
    y = round(f.y * H)
  return { x, y, w: round((f.x + f.w) * W) - x, h: round((f.y + f.h) * H) - y }
}
function hash(x, y) {
  let z = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77) ^ 0x1289
  z = Math.imul(z ^ (z >>> 16), 0x7feb352d)
  z = Math.imul(z ^ (z >>> 15), 0x846ca68b)
  return ((z ^ (z >>> 16)) & 65535) / 65535 - 0.5
}
function ink(ctx, plan, grain, W, H, top, end) {
  const { blocks, colors, span } = plan
  const ramp = colors.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)))
  const cols = new Float32Array(W * 3)
  for (let x = 0; x < W; x++) {
    const t = clamp(((x + 0.5) / W - (1 - span) / 2) / span) * (ramp.length - 1),
      k = Math.min(ramp.length - 2, Math.floor(t)),
      m = t - k
    for (let j = 0; j < 3; j++) cols[3 * x + j] = (1 - m) * ramp[k][j] + m * ramp[k + 1][j]
  }
  const amp = clamp(grain, 0, 36) * Math.sqrt(3) * clamp(W / 5600, 0.27, 1)
  for (const f of blocks) {
    const { x, y, w, h } = pix(f, W, H)
    for (let y0 = Math.max(y, top), finish = Math.min(end, y + h); y0 < finish; y0 += 96) {
      const height = Math.min(96, finish - y0)
      if (w < 1) continue
      const buf = ctx.createImageData(w, height),
        data = buf.data
      let k = 0
      for (let j = 0; j < height; j++) {
        const v = y0 + j
        let old = hash(x, v) + hash(x, v + 1)
        for (let i = x; i < x + w; i++) {
          let next = hash(i + 1, v) + hash(i + 1, v + 1)
          const noise = (old + next) * amp
          old = next
          data[k++] = cols[3 * i] + noise
          data[k++] = cols[3 * i + 1] + noise
          data[k++] = cols[3 * i + 2] + noise
          data[k++] = 255
        }
      }
      ctx.putImageData(buf, x, y0 - top)
    }
  }
}
async function band(ctx, W, H, top, end, plan, map, grain, opts) {
  ctx.save()
  try {
    const bg = ctx.createLinearGradient(0, 0, W, 0)
    plan.colors.forEach((color, i) => bg.addColorStop(i / (plan.colors.length - 1), color))
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, end - top)
    ctx.fillStyle = '#0d1b20b7'
    ctx.fillRect(0, 0, W, end - top)
    for (let i = 0; i < plan.frames.length; i++) {
      const f = plan.frames[i],
        p = map.get(f.id)
      const { x, y, w, h } = pix(f, W, H)
      if (y >= end || y + h <= top || w < 1 || h < 1) continue
      if (opts.cancel?.()) throw Error('已取消')
      const last = y + h <= end
      let small = opts.tiles?.get(f.id)
      if (!small) {
        let view
        try {
          const source = await opts.file(p)
          if (!source) throw Error('未找到原片')
          view = opts.preview ? await openImage(source) : await decode(source)
          if (!last && opts.tiles && opts.bytes + w * h * 4 < 24 * 1024 * 1024) {
            const [c, g] = bitmap(w, h)
            drawOne(g, view.img, f, p, plan.ratio, 0, 0, w, h)
            small = c
            opts.tiles.set(f.id, c)
            opts.bytes += w * h * 4
          } else drawOne(ctx, view.img, f, p, plan.ratio, x, y - top, w, h)
        } catch (e) {
          throw Error(p.name + ' · ' + e.message)
        } finally {
          view?.close()
        }
      }
      if (small) {
        ctx.drawImage(small, x, y - top)
        if (last) {
          opts.tiles.delete(f.id)
          opts.bytes -= w * h * 4
          dispose(small)
        }
      }
      opts.step?.(i, last)
    }
    ink(ctx, plan, grain, W, H, top, end)
  } finally {
    ctx.restore()
  }
}
export async function preview(plan, photos, s, opts = {}, edge = 1290) {
  const [w, h] = dimensions(s, edge),
    [c, g] = bitmap(w, h)
  try {
    await band(g, w, h, 0, h, plan, new Map(photos.map(p => [p.id, p])), s.grain, {
      ...opts,
      preview: true,
      file: p => p.thumb,
    })
    return await toBlob(c, 0.93)
  } finally {
    dispose(c)
  }
}
export async function jpeg(
  plan,
  photos,
  s,
  file,
  progress = () => {},
  cancel = () => {},
  forceLines = false
) {
  verify(plan, photos)
  const [W, H] = dimensions(s),
    map = new Map(photos.map(p => [p.id, p]))
  const opts = { file, cancel, tiles: new Map(), bytes: 0 }
  if (!forceLines && W * H <= 10500000) {
    const [c, g] = bitmap(W, H)
    try {
      opts.step = i => progress((0.96 * (i + 1)) / plan.frames.length)
      await band(g, W, H, 0, H, plan, map, s.grain, opts)
      if (cancel()) throw Error('已取消')
      let b = await toBlob(c, 0.96)
      if (b.type !== 'image/jpeg') throw Error('当前浏览器无法直接保存 JPEG')
      return b
    } finally {
      dispose(c)
    }
  }
  // Bound drawing memory to a strip plus a capped tile cache. JPEG MCU state lives in the worker.
  const rows = W > 5300 ? 320 : 480
  const worker = new Worker(url('engine/lines.js'))
  const call = (message, tr = []) =>
    new Promise((ok, no) => {
      const t = setTimeout(() => no(Error('编码超时，请保持页面在前台')), 80000)
      worker.onmessage = e => {
        clearTimeout(t)
        if (e.data.error) no(Error(e.data.error))
        else ok(e.data.chunk)
      }
      worker.onerror = () => {
        clearTimeout(t)
        no(Error('浏览器阻止了分块编码，请尝试 2048 像素'))
      }
      worker.postMessage(message, tr)
    })
  let chunks = [],
    c = null
  try {
    const [screen, ctx] = bitmap(W, Math.min(rows, H))
    c = screen
    await call({ w: W, h: H, q: 94 })
    for (let y = 0; y < H; y += rows) {
      if (cancel()) throw Error('已取消')
      const end = Math.min(y + rows, H)
      await band(ctx, W, H, y, end, plan, map, s.grain, opts)
      const bytes = ctx.getImageData(0, 0, W, end - y).data
      const part = await call({ bytes, rows: end - y }, [bytes.buffer])
      chunks.push(part)
      progress(end / H)
      await pause(0)
    }
    return new Blob(chunks, { type: 'image/jpeg' })
  } finally {
    if (c) dispose(c)
    for (const tile of opts.tiles.values()) dispose(tile)
    opts.tiles.clear()
    worker.terminate()
  }
}
