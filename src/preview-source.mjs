// Photos hands a website File objects, not PHAsset identifiers. This module
// works only on files the browser has already released to this page.
import exifr from 'exifr/dist/lite.esm.mjs'
import * as M from './media.mjs'
import * as DB from './store.mjs'
const prefix = 256 * 1024,
  part = 8192
export const batchSize = 8
export const isFull = id => /^[a-f0-9]{64}$/.test(id || '')
export const fullOf = p => (isFull(p.id) ? p.id : isFull(p.sha) ? p.sha : null)
function jpegSize(a) {
  if (a[0] !== 255 || a[1] !== 216) return null
  for (let i = 2; i + 9 < a.length; ) {
    if (a[i++] !== 255) break
    while (a[i] === 255) i++
    const tag = a[i++]
    if (tag === 218 || tag === 217) break
    if (tag === 1 || (tag >= 208 && tag <= 215)) continue
    const n = a[i] * 256 + a[i + 1]
    if (n < 2 || i + n > a.length) break
    if (n >= 8 && [192, 193, 194].includes(tag)) {
      const w = a[i + 5] * 256 + a[i + 6],
        h = a[i + 3] * 256 + a[i + 4]
      if (w && h) return { w, h }
      break
    }
    i += n
  }
  return null
}
// Embedded thumbnails sometimes describe a different crop or orientation.
// Fall back to the main image if the preview would give a misleading layout.
export async function previewView(file, header, options, metadata) {
  const signal = options.signal,
    size = jpegSize(new Uint8Array(header))
  if (size) {
    let orientation
    try {
      orientation = (await exifr.orientation(header)) || 1
    } catch {
      orientation = 0
    }
    if (orientation === 1) {
      if (!metadata.editor) {
        let tiny
        try {
          const thumb = await exifr.thumbnail(header)
          if (thumb?.length) {
            tiny = await M.openImage(new Blob([thumb], { type: 'image/jpeg' }), signal)
            if (
              Math.max(tiny.w, tiny.h) >= (options.deep ? 512 : 160) &&
              Math.min(tiny.w, tiny.h) >= 90 &&
              Math.abs(Math.log((tiny.w * size.h) / (size.w * tiny.h))) < 0.02
            ) {
              return { ...tiny, sourceWidth: size.w, sourceHeight: size.h, origin: 'embedded' }
            }
          }
        } catch (e) {
          if (signal.aborted) throw e
        }
        tiny?.close()
      }
      if (typeof createImageBitmap === 'function' && Math.max(size.w, size.h) > 960) {
        const scale = 960 / Math.max(size.w, size.h)
        const w = Math.max(1, Math.round(size.w * scale)),
          h = Math.max(1, Math.round(size.h * scale))
        let img
        try {
          img = await M.bounded(
            () =>
              createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }),
            signal,
            30000
          )
          if (
            (img.width === w && img.height === h) ||
            (img.width === size.w && img.height === size.h)
          )
            return {
              img,
              w: img.width,
              h: img.height,
              sourceWidth: size.w,
              sourceHeight: size.h,
              origin: 'scaled',
              close: () => img.close(),
            }
        } catch (e) {
          if (signal.aborted) throw e
        }
        img?.close()
      }
    }
  }
  // HEIC, rotated JPEGs and files without a usable preview need a decoder.
  // Keep just one live decoded photo and dispose it before starting inference.
  const view = await M.decode(file, signal)
  return { ...view, origin: 'scaled' }
}
async function readPart(f, b, detail, whole = false) {
  const wantHeader = !whole && f.size > prefix
  const file = wantHeader ? new File([f.slice(0, prefix)], f.name, { type: f.type }) : f
  b.readSince = Date.now()
  b.readSize = file.size
  try {
    return await M.readPhoneBytes(file, b.controller.signal, (n, skip) => {
      b.readBytes = n
      b.skipRead = skip
      detail(wantHeader ? '读取预览信息' : '读取第 ' + (b.done + 1) + ' 张原片')
    })
  } finally {
    b.skipRead = null
  }
}
async function sampleOf(f, head, signal) {
  const middle = Math.max(prefix, Math.floor((f.size - part) / 2))
  const sample = new Blob([
    String(f.size) + '/',
    head,
    f.slice(middle, middle + part),
    f.slice(-part),
  ])
  return 'q-' + (await M.signature(sample, signal))
}
// A sample groups possible matches. While both originals are available, a
// complete digest is required to discard either, even on matching samples.
export async function ensureFull(doc, p, signal) {
  if (fullOf(p)) return fullOf(p)
  const file = await DB.photoFile(doc, p)
  if (!file) return null
  const sha = await M.signature(file, signal)
  if (isFull(sha)) p.sha = sha
  return sha
}
export function inputIndex(doc) {
  const byId = new Map(),
    legacySizes = new Set(),
    sampleSizes = new Set(),
    bySample = new Map()
  function add(p) {
    byId.set(p.id, p)
    if (fullOf(p)) byId.set(fullOf(p), p)
    const key = p.sample || (/^q-/.test(p.id) ? p.id : null)
    if (key) {
      sampleSizes.add(p.size)
      if (!bySample.has(key)) bySample.set(key, [])
      bySample.get(key).push(p)
    } else if (p.size > prefix || !p.size) legacySizes.add(p.size || 0)
  }
  doc.photos.forEach(add)
  return { add, byId, legacySizes, sampleSizes, bySample }
}
export async function inspectFile(f, b, doc, index, detail) {
  const signal = b.controller.signal
  const headOnly = f.size > prefix && (b.quick || index.sampleSizes.has(f.size))
  const phone = b.apple || b.quick
  let head,
    bytes,
    id,
    sample = '',
    existing
  if (headOnly) {
    head = phone
      ? await readPart(f, b, detail)
      : await M.bounded(() => f.slice(0, prefix).arrayBuffer(), signal)
    sample = await sampleOf(f, head, signal)
  }
  const candidates = sample && index.bySample.get(sample)
  if (
    !b.quick ||
    !headOnly ||
    candidates ||
    index.legacySizes.has(f.size) ||
    index.legacySizes.has(0)
  ) {
    if (phone) bytes = await readPart(f, b, detail, true)
    detail(candidates ? '核对疑似重复照片' : '检查重复照片')
    id = await M.signature(f, signal, bytes)
    existing = index.byId.get(id)
    if (candidates && !existing) {
      for (const p of candidates) {
        const digest = await ensureFull(doc, p, signal)
        if (digest) index.byId.set(digest, p)
        if (digest === id) {
          existing = p
          break
        }
      }
      // A preview-only draft cannot supply the old file for a full comparison.
      // Only relink a unique, identically named candidate. Ambiguous cases stay missing.
      if (!existing && candidates.length === 1) {
        const p = candidates[0]
        if (p.missing && !fullOf(p) && p.name === f.name && p.size === f.size) {
          existing = p
          p.sha = id
          index.byId.set(id, p)
        }
      }
    }
  } else id = sample
  return { id: existing?.id || id, existing, bytes, head: head || bytes, sample }
}
