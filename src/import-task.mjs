// Keep the list as local File/entry references. Only the photo being analyzed is read.
import { accepted, folderPhoto, skipFolder, pause } from './media.mjs'
import { topics } from './select.mjs'

// iPadOS can request a desktop site while still using the native Photos sheet.
export const appleTouch =
  typeof navigator !== 'undefined' &&
  (/iP(?:hone|ad|od)/i.test(navigator.userAgent) ||
    (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1))
export function intake(mode, s, created, device = false) {
  const now = Date.now(),
    isDir = mode === 'dir' || mode === 'linkdir',
    linking = mode === 'link' || mode === 'linkdir'
  return {
    ingest: true,
    mode,
    isDir,
    linking,
    updated: 0,
    created,
    device,
    apple: appleTouch,
    quick: appleTouch && !isDir && !device && mode === 'normal' && s.quick !== false,
    embedded: 0,
    scaled: 0,
    started: now,
    changed: now,
    phase: 'wait',
    text: isDir ? '等待文件夹' : '等待选择照片',
    topics: linking ? '核对原片' : topics.filter((_, i) => s.weights[i]).join(' · '),
    jpegOnly: isDir && !device && s.folderJpeg !== false,
    progress: 0,
    total: 0,
    scanned: 0,
    found: 0,
    scannedDirs: 0,
    ignoredDirs: 0,
    failedDirs: 0,
    skipped: 0,
    done: 0,
    matched: 0,
    added: 0,
    dupe: 0,
    failed: 0,
    linked: 0,
    extra: 0,
    saved: 0,
    pause: false,
    halt: false,
    pausedMs: 0,
    pausedAt: 0,
    controller: new AbortController(),
  }
}
export function stage(b, phase, text, detail = '') {
  Object.assign(b, { phase, text, detail, changed: Date.now(), progress: 0 })
  b.tick?.()
}
export function elapsed(b, now = Date.now()) {
  return Math.max(0, (b.pausedAt || now) - b.started - b.pausedMs)
}
export function pauseJob(b) {
  if (b.halt || b.phase !== 'photos') return
  b.pause = !b.pause
  if (b.pause) b.pausedAt = Date.now()
  else if (b.pausedAt) {
    b.pausedMs += Date.now() - b.pausedAt
    b.pausedAt = 0
    b.changed = Date.now()
  }
  b.tick?.()
}
export function timeLabel(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000)),
    pad = v => String(v).padStart(2, '0')
  return (
    (seconds >= 3600 ? Math.floor(seconds / 3600) + ':' : '') +
    pad(Math.floor(seconds / 60) % 60) +
    ':' +
    pad(seconds % 60)
  )
}
export function eta(b, now) {
  if (
    !b.processingAt ||
    b.done < 3 ||
    b.done >= b.total ||
    b.pause ||
    b.halt ||
    b.phase !== 'photos'
  )
    return ''
  const active = elapsed(b, now) - b.processingAt
  if (active < 1500) return ''
  const seconds = Math.max(1, Math.round(((b.total - b.done) * active) / (1000 * b.done)))
  if (seconds < 60) return '约剩 ' + seconds + ' 秒'
  if (seconds < 3600) return '约剩 ' + Math.ceil(seconds / 60) + ' 分钟'
  return (
    '约剩 ' + Math.floor(seconds / 3600) + ' 小时 ' + Math.floor((seconds % 3600) / 60) + ' 分钟'
  )
}
// FileSystemEntry objects must be captured synchronously while the drop is active.
export function dropped(dt) {
  const roots = []
  for (const item of Array.from(dt?.items || [])) {
    if (item.kind !== 'file') continue
    let itemEntry
    try {
      itemEntry = (item.getAsEntry || item.webkitGetAsEntry)?.call(item)
    } catch {}
    if (itemEntry?.isDirectory || itemEntry?.isFile) roots.push(itemEntry)
    else {
      const file = item.getAsFile?.()
      if (file) roots.push({ local: file, name: file.name, isFile: true })
    }
  }
  if (roots.length) return { roots, isFolder: roots.some(e => e.isDirectory) }
  const files = Array.from(dt?.files || [])
  return { files, isFolder: files.some(f => f.webkitRelativePath) }
}

function batch(reader, b) {
  return new Promise((ok, no) => {
    let timer
    const finish = (fn, x) => {
      clearTimeout(timer)
      b.controller.signal.removeEventListener('abort', stop)
      fn(x)
    }
    const stop = () => finish(ok, [])
    if (b.halt) {
      stop()
      return
    }
    b.controller.signal.addEventListener('abort', stop, { once: true })
    timer = setTimeout(() => finish(no, Error('目录暂时无响应')), 30000)
    try {
      reader.readEntries(
        a => finish(ok, a),
        e => finish(no, e)
      )
    } catch (e) {
      finish(no, e)
    }
  })
}
export async function scanIncoming(source, b) {
  const list = []
  const add = (file, rel, entry) => {
    b.scanned++
    if ((b.isDir && !folderPhoto(file, b.jpegOnly, rel)) || (!b.jpegOnly && !accepted(file))) {
      b.skipped++
      return
    }
    list.push({ name: file.name, file: entry ? null : file, entry, rel })
    b.found++
  }
  let last = Date.now()
  const update = async () => {
    last = Date.now()
    b.changed = last
    b.tick?.()
    await pause(0)
  }
  if (source.roots) {
    // Breadth first. Chromium returns at most one batch at a time. Drain until an empty batch.
    const q = source.roots.map(e => ({ e, rel: e.name }))
    for (let k = 0; k < q.length && !b.halt; k++) {
      const { e, rel } = q[k]
      if (!e.isDirectory) {
        add(e.local || e, rel, e.local ? null : e)
        continue
      }
      b.scannedDirs++
      b.folder = rel.slice(-110)
      try {
        const reader = e.createReader()
        while (!b.halt) {
          const rows = await batch(reader, b)
          if (!rows?.length) break
          for (const child of rows) {
            const path = rel + '/' + child.name
            if (child.isDirectory) {
              if (skipFolder(child.name)) {
                b.ignoredDirs++
                continue
              }
              q.push({ e: child, rel: path })
            } else if (child.isFile) add(child, path, child)
          }
          if (Date.now() - last >= 75) await update()
        }
      } catch {
        b.failedDirs++
      }
      if (Date.now() - last >= 75) await update()
    }
  } else {
    // Do not turn a native list of tens of thousands of raw files into multiple large arrays.
    const files = source.files
    b.listSize = files?.length || 0
    for (let i = 0; i < b.listSize && !b.halt; i++) {
      try {
        const f = files[i]
        add(f, f.webkitRelativePath || '', null)
      } catch {
        b.skipped++
      }
      if ((i & 63) === 63) {
        b.progress = (i + 1) / b.listSize
        if (Date.now() - last >= 22) await update()
      }
    }
  }
  b.total = list.length
  b.changed = Date.now()
  return list
}
export function readCandidate(row) {
  if (row.file) return Promise.resolve(row.file)
  return new Promise((ok, no) => {
    const timer = setTimeout(() => no(Error('等待文件超时')), 45000)
    try {
      row.entry.file(
        f => {
          clearTimeout(timer)
          ok(f)
        },
        e => {
          clearTimeout(timer)
          no(e)
        }
      )
    } catch (e) {
      clearTimeout(timer)
      no(e)
    }
  })
}
