import { intake, elapsed, stage, scanIncoming, readCandidate, dropped } from './import-task.mjs'
import * as DB from './store.mjs'
import { inputIndex, inspectFile, ensureFull, previewView, batchSize } from './preview-source.mjs'
import { META, mergeMeta, fallback } from './time.mjs'
import * as M from './media.mjs'
import {
  defaultSettings,
  groupFor,
  topics,
  recommend,
  eligible,
  attention,
  crossYear,
  clamp,
} from './select.mjs'
import { stats } from './color.mjs'
import { geometry, arrange, refreshInk, swap, focus, risk } from './layout.mjs'
import { preview, jpeg, verify, dimensions } from './render.mjs'
const blank = () => ({
  tab: 'selected',
  category: -1,
  query: '',
  order: 'date',
  orientation: 'all',
  band: -1,
  limit: 120,
  editor: '',
  month: '',
  day: '',
  by: 'day',
  fold: 'auto',
  overrides: new Map(),
  sizes: new Map(),
})
export const U = {
  settings: defaultSettings(),
  doc: null,
  list: [],
  filters: blank(),
  sheet: null,
  toast: '',
  busy: null,
  error: '',
  slider: null,
  zoom: 1,
  current: null,
  highlight: null,
  preview: '',
  frame: -1,
  swap: null,
  undo: [],
  redo: [],
  download: null,
  cache: 'idle',
  temp: false,
  prompt: null,
  clash: null,
  importMode: 'normal',
  build: 0,
}
let render = () => {},
  timer = null,
  saveTimer = null,
  thumbJob = 0
export function listen(ui) {
  render = ui
}
export function draw() {
  render()
}
export function toast(msg, ms = 4000) {
  U.toast = msg
  clearTimeout(timer)
  timer = setTimeout(() => {
    U.toast = ''
    draw()
  }, ms)
  draw()
}
export function problem(e) {
  const msg = typeof e === 'string' ? e : e?.message || '请重试'
  if (msg === '已取消') toast(msg)
  else {
    U.error = msg
    draw()
  }
}
export function ask(title, message, action, button = '确认', danger = false) {
  U.prompt = { title, message, action, button, danger }
  draw()
}
export function pane(name) {
  U.sheet = name
  U.error = ''
  U.retryDevice = ''
  draw()
}
export function settings() {
  return U.doc?.settings || U.settings
}
export function picked() {
  return U.doc?.photos.filter(p => p.chosen) || []
}
export function missing() {
  return U.doc?.photos.filter(p => p.missing) || []
}
export function busy(text, detail = '', extra = {}) {
  U.busy = { text, detail, progress: 0, halt: false, pause: false, ...extra }
  draw()
  return U.busy
}
export function end() {
  U.busy = null
  draw()
}
export async function drafts() {
  try {
    U.list = await DB.historyList()
    U.temp = false
  } catch {
    U.temp = true
  }
  draw()
}
export async function flush(d = U.doc) {
  if (!d || d.demo || d.deleted) return
  try {
    await DB.save(d)
  } catch {
    d.temp = true
    draw()
  }
}
export function saveSoon() {
  clearTimeout(saveTimer)
  const d = U.doc
  if (d && !d.demo) saveTimer = setTimeout(() => flush(d), 250)
}
function freePreview() {
  thumbJob++
  if (U.preview) URL.revokeObjectURL(U.preview)
  U.preview = ''
  U.rendering = false
}
function freeDownload() {
  if (U.download) URL.revokeObjectURL(U.download.href)
  U.download = null
}
export function closeSheet() {
  if (U.sheet === 'out') freeDownload()
  U.current = null
  U.sheet = null
  U.highlight = null
  U.error = ''
  draw()
}
export function resetFilter(tab = 'selected') {
  U.filters = { ...blank(), tab }
  draw()
}
function resetApp() {
  clearTimeout(saveTimer)
  freePreview()
  freeDownload()
  DB.release(U.doc)
  M.closeEngine()
  Object.assign(U, {
    doc: null,
    sheet: null,
    filters: blank(),
    error: '',
    toast: '',
    report: null,
    current: null,
    frame: -1,
    swap: null,
    undo: [],
    redo: [],
    preview: '',
    highlight: null,
  })
}
export async function home(force = false) {
  if (
    !force &&
    U.doc &&
    (U.doc.temp || U.doc.demo || U.doc.photos.some(p => !p.stored && !p.missing)) &&
    U.doc.photos.length
  ) {
    ask(
      '返回首页？',
      U.doc.demo
        ? '体验中的调整不会修改封面或原作品。需要保留时，可以先另存工程。'
        : U.doc.temp
          ? '当前无法保存草稿。请先另存工程，避免选择记录丢失。'
          : '部分照片只保存了预览，重新打开后需补齐原片。',
      () => home(true),
      '返回首页'
    )
    return
  }
  await flush()
  if (U.doc && !U.doc.demo) U.settings = { ...U.doc.settings, year: U.doc.settings.year }
  resetApp()
  await drafts()
  scrollTo(0, 0)
}
export async function removeDoc(d) {
  ask(
    '删除这份本机草稿？',
    '仅清除这份工程、预览和保存在浏览器中的副本，手机相册和已下载的照片不会改变。',
    async () => {
      try {
        await DB.erase(d.id)
        await drafts()
        toast('已删除本机草稿')
      } catch (e) {
        problem(e)
      }
    },
    '删除草稿',
    true
  )
}
async function upgradeCapture(d, task) {
  if (!d || d.demo) return
  const rows = d.photos.filter(p => p.metaVer !== META)
  if (!rows.length) return
  let changed = false
  const originals = rows.filter(p => p.stored || p.file)
  for (const p of rows) {
    const day = fallback(p.name, '', d.settings.year)
    if (!p.date && day.date) {
      mergeMeta(p, day)
      changed = true
    }
  }
  // Only read cached originals on this device. Missing ones can be matched later.
  if (originals.length) task.text = '补读拍摄信息'
  for (const [i, p] of originals.entries()) {
    if (i % 8 === 0) {
      task.progress = i / originals.length
      task.detail = '更新旧草稿 · ' + i + ' / ' + originals.length + ' 张'
      draw()
      await M.pause(4)
    }
    try {
      const f = await DB.photoFile(d, p)
      if (f) {
        mergeMeta(p, await M.shotDate(f, '', d.settings.year))
        changed = true
      }
    } catch {
      /* Leave this row available for relinking. */
    }
  }
  if (changed) await flush(d)
}
export async function openDoc(value, mode) {
  const task = busy('正在打开工程')
  let d
  try {
    if (mode === 'demo') {
      // The only image in this edition is a flattened preview. The demo has no original files or names.
      const { rects, colors } = JSON.parse(
        await (await M.asset('cover-layout.json', 'application/json')).text()
      )
      d = DB.newDoc({
        ...defaultSettings(2026),
        ratio: [1, 1],
        weights: [30, 0, 0, 0, 0],
        target: rects.length,
        yearOnly: false,
      })
      d.demo = true
      const g = geometry(d.settings),
        frames = []
      const img = await M.openImage(await M.asset('showcase.jpg', 'image/jpeg'))
      const [small, sg] = M.bitmap(64, 64)
      try {
        for (const [i, [x, y, w, h]] of rects.entries()) {
          const left = Math.round(x * img.w),
            top = Math.round(y * img.h)
          const W = Math.round((x + w) * img.w) - left,
            H = Math.round((y + h) * img.h) - top
          const [c, ctx] = M.bitmap(W, H)
          try {
            ctx.drawImage(img.img, left, top, W, H, 0, 0, W, H)
            sg.drawImage(c, 0, 0, 64, 64)
            const info = stats(sg.getImageData(0, 0, 64, 64).data, null)
            const blob = await M.toBlob(c, 0.97),
              n = String(i + 1).padStart(3, '0'),
              id = 'cover-' + n
            const p = DB.attach(
              {
                ...info,
                id,
                name: '封面 ' + n + '.jpg',
                file: blob,
                size: blob.size,
                w: W,
                h: H,
                ar: W / H,
                group: id,
                labels: [0],
                rank: [1, 0, 0, 0, 0],
                manual: true,
                chosen: true,
                mark: '',
                date: '',
                source: '封面预览',
              },
              blob
            )
            d.photos.push(p)
            const zone = g.spaces.find(
              t =>
                x + w * 0.5 >= t.x &&
                x + w * 0.5 < t.x + t.w &&
                y + h * 0.5 >= t.y &&
                y + h * 0.5 < t.y + t.h
            )?.zone
            frames.push({
              x,
              y,
              w,
              h,
              zone,
              id,
              crop: focus(p),
              manual: false,
              locked: false,
              fit: false,
            })
            task.progress = (i + 1) / rects.length
            if (i % 12 === 0) draw()
          } finally {
            M.dispose(c)
          }
        }
      } finally {
        M.dispose(small)
        img.close()
      }
      d.plan = { ...g, frames, colors, fill: [] }
      d.stage = 'layout'
    } else if (mode === 'file') {
      d = await DB.fromFile(value, n => {
        task.progress = n
        draw()
      })
      await flush(d)
    } else d = await DB.resume(value)
    await upgradeCapture(d, task)
    resetApp()
    U.recovery = null
    U.doc = d
    if (!picked().length) U.filters.tab = 'all'
    if (d.stage === 'layout' && d.plan) await updatePreview()
    if (mode === 'demo') toast('封面体验 · 点照片可换位或调整裁切')
    if (picked().some(p => p.missing))
      toast('已选照片缺少原片，可点「补齐原片」重新关联，选片和排版会保留')
    scrollTo(0, 0)
  } catch (e) {
    if (d && U.doc !== d) DB.release(d)
    problem(e)
  } finally {
    end()
  }
}
export function changeStage(stage) {
  U.sheet = null
  U.toast = ''
  U.current = null
  U.swap = null
  U.frame = -1
  if (stage === 'layout') {
    const d = U.doc,
      items = picked()
    try {
      if (!items.length || items.length > 500) throw Error('请选择 1 至 500 张照片后再排版')
      if (items.some(p => !p.thumb)) throw Error('有照片缺少预览，请先补齐原片')
      if (!d.plan || !matches()) {
        d.plan = arrange(items, d.settings, d.plan)
        U.undo = []
        U.redo = []
      }
      d.stage = 'layout'
      updatePreview()
    } catch (e) {
      problem(e)
      return
    }
  } else {
    U.doc.stage = 'gallery'
    if (!picked().length && U.filters.tab === 'selected') U.filters.tab = 'all'
  }
  saveSoon()
  draw()
  scrollTo(0, 0)
}
export function matches() {
  try {
    verify(U.doc.plan, U.doc.photos)
    return true
  } catch {
    return false
  }
}

// One pending picker, one read operation. Input/change, polling and drop may race on Chromium.
let waiting = null
// Only this tab keeps a very small receipt. Never persist a file name, path or object URL in sessionStorage.
const receipt = 'annual-intake-v1'
function rememberJob(b) {
  try {
    if (!b) {
      sessionStorage.removeItem(receipt)
      return
    }
    const { year, target, weights, deep, yearOnly, folderJpeg, preferEdited, quick } = settings()
    sessionStorage.setItem(
      receipt,
      JSON.stringify({
        at: Date.now(),
        id: U.doc?.id || '',
        phase: b.phase,
        settings: { year, target, weights, deep, yearOnly, folderJpeg, preferEdited, quick },
        done: b.saved,
        total: b.total,
      })
    )
  } catch {}
}
export function restoreJob() {
  try {
    const prev = JSON.parse(sessionStorage.getItem(receipt))
    if (!prev || !prev.settings || Date.now() - prev.at > 86400000) return
    const s = prev.settings
    if (
      !/^\d{4}$/.test(s.year) ||
      !Array.isArray(s.weights) ||
      s.weights.length !== 5 ||
      !s.weights.every(Number.isFinite)
    )
      return
    if (!Number.isFinite(+s.target) || +s.target < 1 || +s.target > 500) return
    U.settings = {
      ...U.settings,
      year: s.year,
      target: +s.target,
      weights: s.weights,
      deep: !!s.deep,
      yearOnly: s.yearOnly !== false,
      folderJpeg: s.folderJpeg !== false,
      preferEdited: s.preferEdited !== false,
      quick: s.quick !== false,
    }
    U.recovery = prev
  } catch {
  } finally {
    rememberJob(null)
  }
}
export function pollPicker() {
  const w = waiting
  if (w && w.job.phase === 'wait' && w.el.files?.length) return acceptFiles(w.el)
  if (w) w.job.tick?.()
}
function releasePicker() {
  const w = waiting
  if (!w) return
  waiting = null
  clearInterval(w.timer)
  clearTimeout(w.finishCancel)
  w.el.removeEventListener('cancel', w.cancel)
}
function releaseTask(b) {
  if (U.busy !== b) return
  rememberJob(null)
  releasePicker()
  U.importMode = 'normal'
  U.inputKey = (U.inputKey || 0) + 1
  b.controller.abort()
  end()
}
function newTask(mode, device = false) {
  const b = intake(mode, settings(), !U.doc, device)
  U.toast = ''
  U.sheet = null
  U.error = ''
  U.retryDevice = ''
  U.recovery = null
  U.busy = b
  rememberJob(b)
  draw()
  return b
}
export function stopImport(b, quiet = false) {
  if (!b || !b.ingest || U.busy !== b) return
  if (b.phase === 'wait') {
    b.halt = true
    releaseTask(b)
    if (!quiet) toast('已取消等待，没有导入文件')
    return
  }
  if (b.phase === 'finish') return
  b.halt = true
  b.pause = false
  b.controller.abort()
  if (b.phase === 'photos') M.closeEngine()
  b.tick?.()
}
export function requestFiles(el, mode, device = false) {
  if (U.busy) return
  const b = newTask(mode, device)
  const unavailable = () => {
    if (U.busy === b) {
      b.unavailable = true
      b.changed = Date.now()
      b.tick?.()
    }
  }
  if (!el || (b.isDir && !('webkitdirectory' in el))) {
    unavailable()
    return
  }
  el.value = ''
  const cancel = () => {
    if (waiting?.job !== b) return
    if (el.files?.length) {
      acceptFiles(el)
      return
    }
    // On iOS cancel can also mean a provider failed. Keep the element and
    // its listeners until the user stops or retries. Never guess a download ETA.
    if (b.apple) {
      b.emptyReturn = true
      unavailable()
      return
    }
    // On other platforms allow a brief interval for out-of-order events.
    clearTimeout(waiting.finishCancel)
    waiting.finishCancel = setTimeout(() => {
      if (waiting?.job !== b) return
      if (el.files?.length) {
        acceptFiles(el)
        return
      }
      stopImport(b, true)
      toast('浏览器没有交回文件，可重新选择少量照片试试。', 5500)
    }, 850)
  }
  el.addEventListener('cancel', cancel)
  // Keep the click in the original user gesture. Some browsers only deliver one
  // of input/change or expose files before dispatching either one.
  waiting = {
    el,
    job: b,
    cancel,
    timer: setInterval(() => {
      if (waiting?.job === b && el.files?.length) acceptFiles(el)
    }, 400),
  }
  try {
    el.click()
  } catch {
    unavailable()
  }
}
export function acceptFiles(el) {
  if (!el?.isConnected || !el.files) return
  const b = waiting?.job
  if (U.busy && (!b || U.busy !== b || waiting.el !== el || b.phase !== 'wait')) return
  if (!el.files.length) {
    if (b) {
      b.unavailable = true
      b.emptyReturn = true
      b.tick?.()
    }
    return
  }
  if (b) {
    b.unavailable = false
    b.emptyReturn = false
    b.received = el.files.length
  }
  const mode =
    b?.mode || (el.id === 'directory' ? 'dir' : U.importMode === 'link' ? 'link' : 'normal')
  // Snapshot photo selections before Safari can release or replace the native FileList.
  // Directory selections can include tens of thousands of RAWs so iterate those lazily.
  const files = el.id === 'directory' ? el.files : Array.from(el.files)
  releasePicker()
  return importPhotos({ files }, mode, b)
}
export function acceptDrop(dt) {
  if (U.busy && U.busy.phase !== 'wait') return
  const mode = U.busy?.mode
  const source = dropped(dt)
  if (U.busy) stopImport(U.busy, true)
  if (!source.roots?.length && !source.files?.length) {
    problem('浏览器没有交回可读取的文件，请改用「选择文件夹」或「选择照片」。')
    return
  }
  return importPhotos(
    source,
    mode === 'link' || mode === 'linkdir'
      ? source.isFolder
        ? 'linkdir'
        : 'link'
      : source.isFolder
        ? 'dir'
        : 'normal'
  )
}
async function loadEngine(b, deep) {
  stage(b, 'model', '准备本机识别', '加载本地识别组件')
  rememberJob(b)
  b.modelBytes = 0
  b.modelTotal = 20184515 + (deep ? 17961125 : 0)
  await M.prepare(
    deep,
    t => {
      b.detail = t
      b.changed = Date.now()
      b.tick?.()
    },
    {
      signal: b.controller.signal,
      tick: n => {
        b.modelBytes += n
        b.progress = Math.min(0.999, b.modelBytes / b.modelTotal)
        b.changed = Date.now()
      },
    }
  )
}
function beginPhotos(b, title) {
  stage(b, 'photos', title)
  b.processingAt = elapsed(b)
  b.tick?.()
}
async function checkPause(b, d) {
  if (b.pause && !b.halt) {
    await checkpoint(b, d)
    while (b.pause && !b.halt) await M.pause(140)
  }
  return b.halt
}
async function checkpoint(b, d) {
  if (d.demo || !d.photos.length) return
  await flush(d)
  b.lastSave = Date.now()
  if (!d.temp) b.saved = b.done
  b.storageWarning = !!d.temp
  rememberJob(b)
}
function step(b, n) {
  b.done = n
  b.progress = b.total ? n / b.total : 0
  b.changed = Date.now()
  if (!b.lastPaint || b.changed - b.lastPaint >= 100) {
    b.tick?.()
    b.lastPaint = b.changed
  }
}
async function importPhotos(source, mode = 'normal', pending) {
  if (U.busy && U.busy !== pending) return
  const b = pending || newTask(mode)
  const created = !U.doc
  const errors = []
  let d = U.doc,
    noML = false,
    warn = ''
  const failMsg = b.apple
    ? '请确认原片可用后重新从相册选择，或从「文件」选择已有的照片。'
    : '可以改选较小的日期目录，或用「选择照片」直接多选。'
  const detail = t => {
    b.operation = t
    b.changed = Date.now()
  }
  try {
    stage(b, 'scan', b.isDir ? '正在扫描文件夹' : '正在整理文件')
    rememberJob(b)
    await M.pause(25)
    const files = await scanIncoming(source, b)
    if (b.halt) {
      toast('已停止扫描，原有选择未改变')
      return
    }
    if (!files.length) {
      const summary = '检查了 ' + b.scanned + ' 个文件。'
      if (b.failedDirs) throw Error('有 ' + b.failedDirs + ' 个目录无法读取。' + failMsg)
      if (b.jpegOnly)
        throw Error(
          summary + '未发现可导入的 JPEG。可在「调配额」中关闭「文件夹只读 JPEG」，或直接选择照片。'
        )
      throw Error(
        summary + '未找到可读取的照片。请选择 JPEG、HEIC、PNG、WebP 或 AVIF，或使用「选择文件夹」。'
      )
    }
    if (b.total > 150) await M.pause(110)
    if (b.halt) return
    if (!b.linking) {
      try {
        await loadEngine(b, settings().deep)
      } catch (e) {
        if (b.halt) {
          toast('已停止，尚未开始筛片')
          return
        }
        noML = !M.engineReady().loaded
        warn = noML
          ? '题材识别当前不可用。照片会保留在「全部」，联网后可在更多菜单重新识别。'
          : '观鸟加强暂不可用，已使用场景识别。'
        b.warning = warn
      }
    }
    if (b.halt) return
    if (!d) {
      d = DB.newDoc({ ...U.settings })
      U.doc = d
    }
    const before = d.photos.length,
      lookup = inputIndex(d)
    if (b.quick) {
      b.batches = Math.ceil(files.length / batchSize)
      b.batch = 1
    }
    const needed =
      b.linking && d.photos.every(p => p.size) ? new Set(d.photos.map(p => p.size)) : null
    beginPhotos(
      b,
      b.linking ? '核对原片' : b.quick ? '预览筛片' : noML ? '正在读取照片' : '正在本机筛片'
    )
    b.lastSave = Date.now()
    let lastYield = 0
    for (let i = 0; i < files.length; i++) {
      if (await checkPause(b, d)) break
      if (b.quick && i % batchSize === 0) {
        b.batch = 1 + Math.floor(i / batchSize)
        if (i) {
          b.tick?.()
          await M.pause(65)
        }
      } else if (!b.quick && b.total > 48 && i % 8 === 7 && navigator.maxTouchPoints)
        await M.pause(30)
      const row = files[i]
      b.filename = row.name
      detail('读取文件')
      if (Date.now() > lastYield + 125) {
        b.tick?.()
        await M.pause(1)
        lastYield = Date.now()
      }
      if (await checkPause(b, d)) break
      let p
      try {
        const sourceFile = await M.bounded(() => readCandidate(row), b.controller.signal, 46000)
        const needsHash = !needed || needed.has(sourceFile.size)
        const checked = needsHash ? await inspectFile(sourceFile, b, d, lookup, detail) : {}
        const { id, existing, bytes, head, sample } = checked
        let f = sourceFile
        if (
          bytes &&
          (!existing ||
            existing.missing ||
            existing.metaVer !== META ||
            (!existing.date && !!row.rel))
        )
          f = new File([bytes], sourceFile.name, {
            type: sourceFile.type,
            lastModified: sourceFile.lastModified,
          })
        if (existing) {
          const update = existing.metaVer !== META || (!existing.date && !!row.rel)
          if (update) {
            detail('补读拍摄信息')
            const info = await M.shotDate(f, row.rel, d.settings.year, b.controller.signal)
            mergeMeta(existing, info)
            b.updated++
          }
          if (existing.missing) {
            if (!existing.thumb) {
              const z = await M.analyze(f, id, {
                skip: true,
                rel: row.rel,
                year: d.settings.year,
                signal: b.controller.signal,
                detail,
              })
              DB.attach(existing, z.thumb)
            }
            existing.file = sourceFile
            existing.stored = false
            existing.missing = false
            b.linked++
            p = existing
          } else if (!update) b.dupe++
        } else if (b.linking) b.extra++
        else {
          const z = await M.analyze(f, id, {
            deep: d.settings.deep,
            skip: noML,
            rel: row.rel,
            year: d.settings.year,
            signal: b.controller.signal,
            detail,
            header: b.quick ? head : null,
            previewView: b.quick ? previewView : null,
          })
          if (sample) z.info.sample = sample
          if (b.quick) {
            z.info.previewFirst = true
            if (z.origin === 'embedded') b.embedded++
            else b.scaled++
          }
          if (z.issue) {
            noML = true
            warn = '识别中断，未识别的照片已保留。可稍后用「重新识别」补做。'
            b.warning = warn
          }
          p = DB.attach({ ...z.info, file: sourceFile }, z.thumb)
          p.group = groupFor(p, d.photos)
          if (eligible(p, d.settings)) b.matched++
          lookup.add(p)
          d.photos.push(p)
          b.added++
          if (b.apple) d.batchPending = true
        }
        if (p) {
          b.thumb = p.src
          b.lastName = p.name
          b.labels = p.labels.map(i => topics[i]).join(' · ') || '待确认'
          detail('保存缩略图')
          // Small originals already fit in the header buffer. Large originals
          // stay as File references until the user exports the chosen set.
          const defer = b.quick && !bytes && p.previewFirst
          try {
            await DB.keep(d, p, b.controller.signal, bytes, defer)
          } catch {
            d.temp = true
          }
        }
      } catch (e) {
        if (b.halt) break
        errors.push(row.name + ' · ' + (e.message || '文件读取失败'))
        b.failed++
      }
      step(b, i + 1)
      if (
        b.done === 1 ||
        (b.quick && b.done % batchSize === 0) ||
        Date.now() - b.lastSave > 3200 ||
        (b.done - b.saved >= 32 && !d.temp)
      )
        await checkpoint(b, d)
    }
    if (!d.photos.length) {
      if (created) {
        d.deleted = true
        await DB.erase(d.id).catch(() => {})
        resetApp()
      }
      throw Error(b.halt ? '已取消' : '无法读取照片。' + (errors[0] || '') + ' ' + failMsg)
    }
    stage(b, 'finish', b.linking ? '正在保存关联' : '正在整理选片')
    await M.pause(18)
    if (!b.linking) d.duplicates += b.dupe
    d.issues = d.issues.concat(errors).slice(-75)
    if (b.failedDirs) warn += ' 有 ' + b.failedDirs + ' 个目录无法读取，可单独选择。'
    if (b.added) {
      if (!before) {
        recommend(d.photos, d.settings)
        d.batchPending = false
        U.filters = blank()
        U.filters.tab = picked().length ? 'selected' : 'all'
      } else {
        U.filters = blank()
        U.filters.tab = 'all'
        U.filters.order = 'new'
      }
      d.stage = 'gallery'
    }
    if (d.stage === 'layout' && b.linked) await updatePreview()
    U.report = {
      quick: b.quick,
      batches: b.batches,
      embedded: b.embedded,
      scaled: b.scaled,
      added: b.added,
      linked: b.linked,
      updated: b.updated,
      dupe: b.dupe,
      extra: b.extra,
      skipped: b.skipped,
      failed: b.failed,
      warning: warn,
      paused: b.halt,
      more: !!before && !!b.added,
      total: b.total,
      done: b.done,
      matched: b.matched,
      scanned: b.scanned,
      ignoredDirs: b.ignoredDirs,
      duration: elapsed(b),
      link: b.linking,
    }
    if (warn || b.failed || b.extra || b.halt || (b.added && !picked().length && !b.apple))
      U.sheet = 'report'
    else {
      U.sheet = null
      if (!b.apple || b.linking || !b.added)
        toast(
          [
            b.added ? '已添加 ' + b.added + ' 张' : '',
            b.linked ? '补齐 ' + b.linked + ' 张' : '',
            b.updated ? '补读信息 ' + b.updated + ' 张' : '',
            b.dupe ? '跳过重复 ' + b.dupe + ' 张' : '',
            b.added && before
              ? '已有选择已保留'
              : !before && b.added
                ? '预选 ' + picked().length + ' 张'
                : '',
          ]
            .filter(Boolean)
            .join(' · ') || '没有新增照片',
          5200
        )
    }
    await checkpoint(b, d)
    scrollTo(0, 0)
  } catch (e) {
    if (created && U.doc === d && d && !d.photos.length) {
      d.deleted = true
      resetApp()
    }
    U.retryDevice = b.apple ? (b.linking ? 'link' : 'normal') : ''
    problem(e)
  } finally {
    M.closeEngine()
    releaseTask(b)
  }
}
export async function rescan() {
  const d = U.doc
  if (!d || U.busy) return
  const b = newTask('rescan')
  b.total = d.photos.length
  b.scanned = b.total
  let miss = 0,
    count = 0
  try {
    await loadEngine(b, d.settings.deep)
    if (b.halt) return
    beginPhotos(b, '重新识别照片')
    for (let i = 0; i < d.photos.length; i++) {
      if (await checkPause(b, d)) break
      const p = d.photos[i]
      b.filename = p.name
      b.operation = '读取原片'
      const blob = await DB.photoFile(d, p)
      if (!blob) {
        miss++
        b.failed++
        step(b, i + 1)
        continue
      }
      const z = await M.analyze(blob, p.id, {
        deep: d.settings.deep,
        year: d.settings.year,
        signal: b.controller.signal,
        detail: t => {
          b.operation = t
          b.changed = Date.now()
        },
      })
      if (z.issue) throw Error('识别中断，请稍后重试')
      const { labels, weak, quality, rank, box, unknown, deep, model, lab, color, band, axis } =
        z.info
      mergeMeta(p, z.info)
      Object.assign(p, { rank, box, unknown, deep, model, quality, lab, color, band, axis })
      if (!p.manual) Object.assign(p, { labels, weak })
      b.lastName = p.name
      b.thumb = p.src
      b.labels = p.labels.map(i => topics[i]).join(' · ') || '待确认'
      if (eligible(p, d.settings)) b.matched++
      count++
      step(b, i + 1)
      if (count % 12 === 0) await checkpoint(b, d)
    }
    U.sheet = null
    toast('已更新 ' + count + ' 张的标签，选片不变' + (miss ? ' · 需补齐 ' + miss + ' 张原片' : ''))
  } catch (e) {
    if (!b.halt) problem(e)
  } finally {
    await flush()
    M.closeEngine()
    releaseTask(b)
  }
}
export function choose(p, value) {
  p.chosen = value
  p.mark = value ? 'yes' : 'no'
  saveSoon()
  draw()
}
export async function runSuggest(s, any = false) {
  const d = U.doc
  d.settings = { ...s }
  if (U.report) U.report.more = false
  d.batchPending = false
  const r = recommend(d.photos, s, { any })
  d.stage = 'gallery'
  U.filters = blank()
  U.filters.tab = r.count ? 'selected' : 'all'
  U.sheet = null
  clearTimeout(saveTimer)
  // Save merged selections before confirming, even on an immediate reload.
  const saving = flush(d)
  draw()
  await saving
  if (U.doc !== d) return
  toast('本次选入 ' + r.count + ' 张，已保留手动选择')
}
export async function readCSV(file) {
  try {
    const d = U.doc
    await identifyForRoster(d, d.photos)
    const { matched, missing } = await DB.rosterChanges(file, d)
    ask(
      '套用选片名录？',
      '已匹配 ' +
        matched.size +
        ' 张。' +
        (missing ? '有 ' + missing + ' 张未导入，将跳过。' : '') +
        '这会替换当前勾选，不会更改照片。',
      () => {
        for (const p of d.photos) {
          const r = matched.get(p.id)
          p.chosen = !!r
          p.mark = r ? 'yes' : ''
          if (r) {
            p.flag = !!r.flag
            p.note = String(r.note || '').slice(0, 180)
          }
        }
        d.stage = 'gallery'
        U.sheet = null
        resetFilter()
        saveSoon()
        toast('已套用名录')
      },
      '套用名录'
    )
  } catch (e) {
    problem(e)
  }
}
export async function updatePreview() {
  const d = U.doc,
    job = ++thumbJob
  if (!d?.plan) return
  U.rendering = true
  draw()
  try {
    const out = await preview(
      d.plan,
      d.photos,
      d.settings,
      { cancel: () => job !== thumbJob },
      Math.max(1280, Math.min(1950, Math.round(window.innerWidth * 1.7)))
    )
    if (job === thumbJob) {
      if (U.preview) URL.revokeObjectURL(U.preview)
      U.preview = URL.createObjectURL(out)
    }
  } catch (e) {
    if (job === thumbJob) problem(e)
  } finally {
    if (job === thumbJob) {
      U.rendering = false
      draw()
    }
  }
}
function snapshot() {
  const d = U.doc
  return {
    s: { ...d.settings },
    plan: JSON.parse(JSON.stringify(d.plan)),
    chosen: d.photos.map(p => [p.chosen, p.mark]),
  }
}
function setSnap(rec) {
  const d = U.doc
  d.settings = rec.s
  d.plan = rec.plan
  d.photos.forEach((p, i) => {
    if (rec.chosen[i]) [p.chosen, p.mark] = rec.chosen[i]
  })
  U.frame = -1
  U.swap = null
  U.sheet = null
  saveSoon()
  updatePreview()
}
export function undo(reverse = false) {
  const [a, b] = reverse ? [U.redo, U.undo] : [U.undo, U.redo]
  if (!a.length) return
  b.push(snapshot())
  setSnap(a.pop())
}
export function mutate(fn, redraw = true) {
  const old = snapshot()
  try {
    fn()
    U.undo.push(old)
    if (U.undo.length > 16) U.undo.shift()
    U.redo = []
    U.sheet = null
    U.swap = null
    saveSoon()
    if (redraw) updatePreview()
    else draw()
  } catch (e) {
    setSnap(old)
    problem(e)
  }
}
export function style(patch) {
  const d = U.doc
  mutate(() => {
    d.settings = { ...d.settings, ...patch }
    if (patch.ratio || patch.span || patch.year || patch.order || 'reverse' in patch) {
      d.plan = arrange(picked(), d.settings, d.plan)
      U.frame = -1
    } else if (patch.palette) refreshInk(d.plan, d.photos, d.settings)
  }, !patch.edge)
}
export function chooseFrame(i) {
  if (U.swap !== null) {
    const j = U.swap
    if (i === j) {
      U.swap = null
      draw()
      return
    }
    mutate(() => {
      swap(U.doc.plan, i, j, U.doc.photos, settings())
      U.frame = i
    })
  } else {
    U.frame = i
    draw()
  }
}
export function replaceFrame(p) {
  const f = U.doc.plan.frames[U.frame]
  if (f.locked || p.missing) {
    problem('请先解锁当前照片或补齐原片')
    return
  }
  mutate(() => {
    let src = U.doc.photos.find(q => q.id === f.id)
    src.chosen = false
    src.mark = 'no'
    p.chosen = true
    p.mark = 'yes'
    f.id = p.id
    f.crop = focus(p)
    f.fit = false
    f.manual = false
    f.fit = risk(f, p, U.doc.plan.ratio)
    refreshInk(U.doc.plan, U.doc.photos, settings())
  })
}
export function present(blob, name, kind = 'photo') {
  freeDownload()
  U.download = { blob, href: URL.createObjectURL(blob), name, kind }
  U.sheet = 'out'
  draw()
}
export function filename(tag, ext) {
  return settings().year + '年度影像-' + tag + '.' + ext
}
export async function output() {
  const d = U.doc
  try {
    if (!matches()) {
      freePreview()
      d.plan = arrange(picked(), d.settings, d.plan)
      U.undo = []
      U.redo = []
    }
    const count = picked().filter(p => p.missing).length
    if (count)
      throw Error('已选照片中有 ' + count + ' 张需要补齐原片。可在选片页重新关联，排版会保留。')
    const s = d.settings,
      [w, h] = dimensions(s)
    const selected = picked(),
      countSelected = selected.length,
      seen = new Set()
    const controller = new AbortController()
    U.sheet = null
    const task = busy('生成高清 JPEG', w + ' × ' + h + ' 像素', { canStop: true, controller })
    await flush()
    M.closeEngine()
    if (!U.preview || U.rendering) await updatePreview()
    const original = async p => {
      if (!p.chosen) throw Error('照片未入选，请重新排版')
      if (!seen.has(p.id)) {
        seen.add(p.id)
        task.detail = '读取入选原片 ' + seen.size + ' / ' + countSelected + ' 张 · ' + w + ' × ' + h
        draw()
      }
      const f = await DB.photoFile(d, p)
      if (!f || !p.previewFirst || p.stored || !p.file) return f
      const bytes = await M.readPhoneBytes(f, controller.signal, () => {})
      const sha = await M.signature(f, controller.signal, bytes)
      if (p.sha && p.sha !== sha) throw Error('原片内容已变化，请重新关联')
      p.sha = sha
      await DB.keepOriginal(d, p, controller.signal, bytes)
      if (seen.size % batchSize === 0) await flush(d)
      return new File([bytes], f.name, { type: f.type, lastModified: f.lastModified })
    }
    const blob = await jpeg(
      d.plan,
      d.photos,
      s,
      original,
      n => {
        task.progress = n
        draw()
      },
      () => task.halt
    )
    if (!task.halt) present(blob, filename(w + 'x' + h, 'jpg'))
  } catch (e) {
    if (!U.busy?.halt) problem(e)
  } finally {
    await flush(d)
    end()
  }
}
export async function pack() {
  try {
    const task = busy('正在保存工程', '包含缩略图、勾选和排版，不包含原片')
    const data = await DB.portable(U.doc, n => {
      task.progress = n
      draw()
    })
    present(data, filename('工程', 'year.json'), 'project')
  } catch (e) {
    problem(e)
  } finally {
    end()
  }
}
async function identifyForRoster(doc, items) {
  const pending = items.filter(p => p.id.startsWith('q-') && !p.sha && !p.missing)
  if (!pending.length) return
  const controller = new AbortController(),
    task = busy('核对名录中的照片', '', { controller, canStop: true })
  try {
    for (const [i, p] of pending.entries()) {
      task.detail = '检查文件内容 ' + (i + 1) + ' / ' + pending.length
      task.progress = i / pending.length
      draw()
      await ensureFull(doc, p, controller.signal)
    }
    if (task.halt) throw Error('已取消')
  } finally {
    await flush(doc)
    end()
  }
}
export async function csv() {
  if (!picked().length) {
    problem('请至少选择一张照片')
    return
  }
  try {
    await identifyForRoster(U.doc, picked())
    present(DB.roster(U.doc), filename('选片名录', 'csv'), 'roster')
  } catch (e) {
    problem(e)
  }
}
export function shareFile() {
  const out = U.download
  try {
    if (!out) return
    const file = new File([out.blob], out.name, { type: out.blob.type.split(';')[0] })
    if (navigator.canShare?.({ files: [file] })) return file
  } catch {}
}
export async function share() {
  let file = shareFile()
  if (!file) return
  try {
    await navigator.share({ title: file.name, files: [file] })
  } catch (e) {
    if (e.name !== 'AbortError') toast('分享暂时不可用，请用下载按钮保存')
  }
}
export async function offline() {
  if (M.embedded || M.desktopHost) return toast('此文件已内置程序、模型和封面')
  try {
    if (!navigator.serviceWorker || !window.isSecureContext)
      throw Error('离线安装需要 HTTPS 或本机地址')
    const task = busy('保存离线资源', '包括识别模型、封面和 HEIC 解码器')
    const files = JSON.parse(await (await M.asset('assets.json', 'application/json')).text())
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      M.pause(15000).then(() => {
        throw Error('离线安装尚未就绪，请稍后重试')
      }),
    ])
    let sw = reg.active
    const c = new MessageChannel()
    await new Promise((ok, no) => {
      let timer = setTimeout(() => no(Error('缓存超时，请检查网络并重试')), 150000)
      c.port1.onmessage = ({ data }) => {
        if (data.error) {
          clearTimeout(timer)
          no(Error('缓存未完成，请检查存储空间和网络后重试'))
        } else if (data.done) {
          clearTimeout(timer)
          ok()
        } else {
          task.progress = data.count / files.length
          draw()
        }
      }
      sw.postMessage({ cmd: 'offline' }, [c.port2])
    })
    U.cache = 'ready'
    toast('离线资源已备好，本机原片可断网处理')
  } catch (e) {
    problem(e)
  } finally {
    end()
  }
}
export async function setupOffline() {
  if (M.embedded || M.desktopHost) {
    U.cache = 'ready'
    return
  }
  if (!navigator.serviceWorker || !window.isSecureContext) {
    U.cache = 'unsupported'
    return
  }
  try {
    await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
    const reg = await navigator.serviceWorker.ready
    const channel = new MessageChannel()
    channel.port1.onmessage = ({ data }) => {
      U.cache = data.ready ? 'ready' : 'idle'
      draw()
    }
    reg.active?.postMessage({ cmd: 'check' }, [channel.port2])
  } catch {
    U.cache = 'unsupported'
    draw()
  }
}
