import exifr from 'exifr/dist/lite.esm.mjs'
import { stats } from './color.mjs'
import { readMetadata } from './time.mjs'
import { classify, scoreModel } from './select.mjs'
export const embedded = !!document.getElementById('asset-map')
export const desktopHost = location.hostname === 'annual-photo.example'
const blobs = new Map()
function inline(path, type) {
  if (blobs.has(path)) return blobs.get(path)
  const el = document.getElementById('asset:' + path)
  if (!el) throw Error('缺少离线资源 ' + path)
  const z = el.textContent.trim(),
    bufs = []
  for (let i = 0; i < z.length; i += 65536) {
    const seg = atob(z.slice(i, i + 65536)),
      bytes = new Uint8Array(seg.length)
    for (let j = 0; j < seg.length; j++) bytes[j] = seg.charCodeAt(j)
    bufs.push(bytes)
  }
  const f = new Blob(bufs, { type })
  blobs.set(path, f)
  return f
}
const urls = new Map()
export function url(path, type = 'application/javascript') {
  if (!embedded) return new URL('./' + path, document.baseURI).href
  if (!urls.has(path)) urls.set(path, URL.createObjectURL(inline(path, type)))
  return urls.get(path)
}
export async function asset(path, type = 'application/octet-stream') {
  if (embedded) return inline(path, type)
  const res = await fetch(url(path), { credentials: 'same-origin' })
  if (!res.ok || res.headers.get('Content-Type')?.includes('text/html'))
    throw Error('资源暂时不可用，请联网重试')
  return await res.blob()
}
export const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
export function bitmap(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { alpha: false, willReadFrequently: true })
  if (!g) {
    dispose(c)
    throw Error('绘图内存不足，请换用较小的尺寸')
  }
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  return [c, g]
}
export function dispose(canvas) {
  canvas.width = 1
  canvas.height = 1
}
export const toBlob = (c, quality = 0.94) =>
  new Promise((res, rej) =>
    c.toBlob(b => (b ? res(b) : rej(Error('图片编码失败，请改用较小尺寸'))), 'image/jpeg', quality)
  )
// A local or iCloud-backed File can remain pending after the picker has returned.
// Stop must still work in that case. Never let a late result mutate the next import.
export function bounded(read, signal, ms = 75000, reason = '读取原片超时') {
  if (signal?.aborted) return Promise.reject(Error('已取消'))
  return new Promise((yes, no) => {
    const done = (fn, value) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', cancel)
      fn(value)
    }
    const cancel = () => done(no, Error('已取消'))
    const timer = setTimeout(() => done(no, Error(reason)), ms)
    signal?.addEventListener('abort', cancel, { once: true })
    Promise.resolve()
      .then(read)
      .then(
        v => done(yes, v),
        e => done(no, e)
      )
  })
}
export async function openImage(file, signal) {
  const src = URL.createObjectURL(file),
    img = new Image()
  const revoke = () => {
    img.onload = img.onerror = null
    URL.revokeObjectURL(src)
    img.removeAttribute('src')
  }
  try {
    await bounded(
      () =>
        new Promise((ok, fail) => {
          img.onload = ok
          img.onerror = () => fail(Error('浏览器无法读取图片'))
          img.src = src
        }),
      signal,
      75000,
      '读取图片超时'
    )
    if (!img.naturalWidth || !img.naturalHeight) throw Error('照片没有有效尺寸')
    return { src, img, w: img.naturalWidth, h: img.naturalHeight, close: revoke }
  } catch (e) {
    revoke()
    throw e
  }
}
let heicModule = null
export const skipFolder = v =>
  /^(?:年度鸟图|年度影像手机版|一体版数据|选片资料|年度试排|试排示例|选片工作记录|@eaDir|\.thumbnails|\.AppleDouble|\.Trash.*)$/i.test(
    v
  )
export function folderPhoto(f, jpegOnly, rel = '') {
  if (f.name.startsWith('._') || (jpegOnly && !/\.(?:jpe?g|jpe|jfif)$/i.test(f.name))) return false
  const parts = String(rel || f.webkitRelativePath || f.name).split(/[\\/]+/)
  return !parts.slice(1, -1).some(skipFolder)
}
export const accepted = f =>
  /\.(jpe?g|jpe|jfif|heic|heif|webp|png|avif)$/i.test(f.name || '') ||
  /^image\/(jpe?g|heic|heif|webp|png|avif)$/i.test(f.type)
export const isHEIC = f => /\.hei[cf]$/i.test(f.name || '') || /^image\/hei[cf]/i.test(f.type)
export async function decode(file, signal) {
  try {
    return await openImage(file, signal)
  } catch (e) {
    if (signal?.aborted || !isHEIC(file)) throw e
    try {
      heicModule ??= await bounded(() => import(url('engine/heic.js')), signal)
      const decoded = await bounded(
        () => heicModule.heicTo({ blob: file, type: 'image/jpeg', quality: 0.98 }),
        signal,
        42000,
        '转换超时'
      )
      return await openImage(decoded, signal)
    } catch {
      throw Error('此 HEIC 无法解码，可改为 JPEG 后重试')
    }
  }
}
// Once Safari hands over a File, read it sequentially. Its URL may be backed by
// a temporary provider. Use the same bytes for the checksum, decoding and IDB.
// FileReader.progress measures this one read, never iCloud's own download.
export function readPhoneBytes(file, signal, notify) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(Error('已取消'))
      return
    }
    if (!file.size) {
      reject(Error('系统返回空文件，请先将照片存到本机'))
      return
    }
    const reader = new FileReader()
    let timer,
      finished = false
    function finish(reason) {
      if (finished) return
      finished = true
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
      reader.onprogress = reader.onerror = reader.onabort = reader.onload = null
      if (reason) {
        if (reader.readyState === 1) reader.abort()
        reject(Error(reason))
      } else resolve(reader.result)
    }
    const cancel = () => finish('已取消'),
      skip = () => finish('手动跳过了等待读取的照片')
    function pulse(n) {
      if (finished) return
      clearTimeout(timer)
      timer = setTimeout(() => finish('读取超时，请将照片存到本机后重试'), 90000)
      notify(n, skip)
    }
    signal.addEventListener('abort', cancel, { once: true })
    reader.onprogress = e => pulse(e.loaded)
    reader.onerror = reader.onabort = () => finish('未能读取照片，请先将照片存到本机')
    reader.onload = () =>
      finish(reader.result?.byteLength === file.size ? '' : '原片读取不完整，请重新选择')
    pulse(0)
    try {
      reader.readAsArrayBuffer(file)
    } catch {
      finish('无法打开原片，请从「文件」重试')
    }
  })
}
export async function signature(file, signal, cached) {
  const bytes = cached || (await bounded(() => file.arrayBuffer(), signal))
  if (signal?.aborted) throw Error('已取消')
  if (globalThis.crypto?.subtle) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    return Array.from(hash, b => b.toString(16).padStart(2, '0')).join('')
  }
  // Non-secure local HTTP preview only. Include the entire file, never just its name.
  let a = 2166136261,
    b = 0
  for (const d of new Uint8Array(bytes)) {
    a = Math.imul(a ^ d, 16777619)
    b = (Math.imul(b, 65599) + d) | 0
  }
  return 'local-' + file.size + '-' + (a >>> 0) + '-' + (b >>> 0)
}
export const shotDate = (file, rel = '', year, signal, header) =>
  bounded(() => readMetadata(file, rel, year, exifr, header), signal, 45000, '读取拍摄信息超时')
let worker = null,
  loaded = false,
  deepReady = false,
  seq = 0,
  pending = new Map()
export function closeEngine() {
  worker?.terminate()
  worker = null
  loaded = false
  deepReady = false
  for (let { reject } of pending.values()) reject(Error('识别已停止'))
  pending.clear()
}
function send(message, transfer) {
  return new Promise((resolve, reject) => {
    let id = ++seq
    let clock = setTimeout(() => {
      pending.delete(id)
      closeEngine()
      reject(Error('识别超时，可先按画质选片'))
    }, 75000)
    pending.set(id, {
      resolve: x => {
        clearTimeout(clock)
        resolve(x)
      },
      reject: e => {
        clearTimeout(clock)
        reject(e)
      },
    })
    try {
      worker.postMessage({ ...message, id }, transfer)
    } catch (e) {
      pending.delete(id)
      clearTimeout(clock)
      reject(e)
    }
  })
}
async function modelData(name, signal, tick) {
  if (embedded) return (await asset(name)).arrayBuffer()
  const res = await fetch(url(name), { credentials: 'same-origin', signal })
  if (!res.ok || res.headers.get('content-type')?.includes('text/html'))
    throw Error('识别资源暂时不可用')
  if (!tick || !res.body?.getReader) return res.arrayBuffer()
  const reader = res.body.getReader(),
    parts = []
  let n = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      parts.push(value)
      n += value.byteLength
      tick(value.byteLength)
    }
  } finally {
    reader.releaseLock()
  }
  const bytes = new Uint8Array(n)
  let offset = 0
  for (const part of parts) {
    bytes.set(part, offset)
    offset += part.length
  }
  return bytes.buffer
}
export async function prepare(deep, note = () => {}, options = {}) {
  const load = new AbortController()
  const abort = () => {
    load.abort()
    closeEngine()
  }
  options.signal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, 120000)
  const data = name => modelData('engine/' + name, load.signal, options.tick)
  try {
    if (options.signal?.aborted) throw Error('已停止')

    if (!worker) {
      worker = new Worker(url('engine/infer.js'), {
        type: embedded ? 'classic' : 'module',
        name: '本机照片分析',
      })
      worker.onmessage = ({ data }) => {
        let item = pending.get(data.id)
        if (item) {
          pending.delete(data.id)
          if (data.error) item.reject(Error(data.error))
          else item.resolve(data)
        }
      }
      worker.onerror = () => closeEngine()
    }
    if (!loaded) {
      note('正在准备本机识别，首次约 20 MB')
      const [wasm, scene] = await Promise.all([data('core.wasm'), data('scene.onnx')])
      note('正在启动本机识别模型')
      await send(
        { cmd: 'load', loader: embedded ? 'inline' : url('engine/loader.js'), wasm, scene },
        [wasm, scene]
      )
      loaded = true
    }
    if (deep && !deepReady) {
      note('正在准备观鸟加强，首次约 18 MB')
      const detector = await data('birds.onnx')
      note('正在启动观鸟加强')
      await send({ cmd: 'load', deep: detector }, [detector])
      deepReady = true
    }
  } finally {
    clearTimeout(timer)
    load.abort()
    options.signal?.removeEventListener('abort', abort)
  }
}
export function engineReady() {
  return { loaded, deepReady }
}
function scenePixels(img, w, h) {
  let [canvas, g] = bitmap(224, 224),
    edge = Math.min(w, h)
  g.drawImage(img, (w - edge) * 0.5, (h - edge) * 0.5, edge, edge, 0, 0, 224, 224)
  const out = g.getImageData(0, 0, 224, 224).data
  dispose(canvas)
  return out
}
async function inference(img, w, h, deep) {
  const main = scenePixels(img, w, h),
    msg = { cmd: 'scan', main }
  const transfer = [main.buffer]
  if (deep && deepReady) {
    const [canvas, g] = bitmap(640, 640)
    const k = 640 / Math.max(w, h),
      rw = Math.max(1, Math.round(k * w)),
      rh = Math.max(1, Math.round(k * h))
    g.fillStyle = '#727272'
    g.fillRect(0, 0, 640, 640)
    g.drawImage(img, 0, 0, rw, rh)
    const wide = g.getImageData(0, 0, 640, 640).data
    dispose(canvas)
    Object.assign(msg, { wide, rw, rh })
    transfer.push(wide.buffer)
  }
  return send(msg, transfer)
}
export async function analyze(file, id, options = {}) {
  options.detail?.('读取拍摄信息')
  const metadata = await shotDate(file, options.rel, options.year, options.signal, options.header)
  options.detail?.(options.previewView ? '准备筛片小图' : '解码照片')
  const view = options.previewView
    ? await options.previewView(file, options.header, options, metadata)
    : await decode(file, options.signal)
  const { img, w, h } = view
  let thumb,
    c,
    released = false
  try {
    // Downsample the full image once, avoiding full-size source tensors.
    const k = Math.min(1, 960 / Math.max(w, h)),
      tw = Math.max(1, Math.round(k * w)),
      th = Math.max(1, Math.round(k * h))
    let g
    ;[c, g] = bitmap(tw, th)
    g.drawImage(img, 0, 0, tw, th)
    view.close()
    released = true
    let raw = null,
      box = null,
      issue = ''
    if (loaded && !options.skip) {
      options.detail?.('识别题材与主体')
      try {
        const result = await inference(c, tw, th, options.deep)
        raw = result.raw
        box = result.box
      } catch (e) {
        if (options.signal?.aborted) throw Error('已取消')
        issue = e.message
        closeEngine()
      }
    }
    if (options.signal?.aborted) throw Error('已取消')
    options.detail?.('分析颜色与细节')
    const [small, sg] = bitmap(64, 64)
    sg.drawImage(c, 0, 0, 64, 64)
    const detail = stats(sg.getImageData(0, 0, 64, 64).data, box)
    dispose(small)
    const sc = Math.min(1, 448 / Math.max(tw, th))
    const [pc, pg] = bitmap(Math.max(1, Math.round(tw * sc)), Math.max(1, Math.round(th * sc)))
    try {
      pg.drawImage(c, 0, 0, pc.width, pc.height)
      thumb = await toBlob(pc, 0.84)
    } finally {
      dispose(pc)
    }
    const info = {
      id,
      name: file.name || '照片.jpg',
      size: file.size,
      w,
      h,
      ar: w / h,
      ...metadata,
      box,
      model: scoreModel,
      deep: !!(options.deep && deepReady && raw),
      ...detail,
      ...classify(raw, box),
      mark: '',
      chosen: false,
      manual: false,
    }
    if (view.sourceWidth && view.sourceHeight) {
      info.w = view.sourceWidth
      info.h = view.sourceHeight
      info.ar = info.w / info.h
    }
    return { info, thumb, issue, origin: view.origin }
  } finally {
    if (c) dispose(c)
    if (!released) view.close()
  }
}
