import { render } from 'preact'
import { useState, useEffect, useRef, useLayoutEffect } from 'preact/hooks'
import {
  Camera,
  Plus,
  Minus,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  FolderOpen,
  FolderPlus,
  ImagePlus,
  Images,
  Album,
  CalendarDays,
  Mountain,
  Building2,
  Bird,
  UsersRound,
  Utensils,
  SlidersHorizontal,
  Clock3,
  ShieldCheck,
  CircleHelp,
  Settings2,
  FileUp,
  FileDown,
  FileSpreadsheet,
  Bookmark,
  Star,
  Play,
  Pause,
  PenLine,
  Trash2,
  Folder,
  MoreHorizontal,
  Search,
  Undo2,
  Redo2,
  Grid2X2,
  Crop,
  Move,
  LockKeyhole,
  LockOpen,
  RotateCcw,
  Repeat2,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  CheckCheck,
  Eye,
  Info,
  Share2,
  Download,
  Library,
  WifiOff,
  HardDrive,
  CircleAlert,
  CircleCheck,
  Palette,
  Maximize2,
  Minimize2,
  ScanEye,
  Leaf,
  Image as Picture,
  Sparkles,
  Smartphone,
  Save,
  BookOpen,
  RectangleHorizontal,
  RectangleVertical,
  Square,
} from 'lucide-preact'
import {
  U,
  changeStage,
  listen,
  draw,
  toast,
  problem,
  ask,
  pane,
  closeSheet,
  home,
  settings,
  picked,
  missing,
  resetFilter,
  saveSoon,
  flush,
  drafts,
  removeDoc,
  openDoc,
  requestFiles,
  acceptFiles,
  acceptDrop,
  stopImport,
  restoreJob,
  pollPicker,
  readCSV,
  choose,
  runSuggest,
  rescan,
  output,
  csv,
  pack,
  setupOffline,
  offline,
  shareFile,
  share,
  chooseFrame,
  mutate,
  replaceFrame,
  style,
  undo,
} from './state.mjs'
import {
  topics,
  hints,
  tones,
  attention,
  crossYear,
  allocations,
  clamp,
  eligible,
} from './select.mjs'
import { bands, fixed } from './color.mjs'
import { risk, cropFor, focus } from './layout.mjs'
import { dimensions, drawOne } from './render.mjs'
import { url, embedded, desktopHost, decode, openImage } from './media.mjs'
import { photoFile } from './store.mjs'
import { dateTitle, monthTitle, calendar, compareShots, timeGroups, META } from './time.mjs'
import { batchSize } from './preview-source.mjs'
import { elapsed, eta, pauseJob, timeLabel, appleTouch } from './import-task.mjs'
const icons = [Bird, Building2, Mountain, UsersRound, Utensils]
const editorNames = { LR: 'Lightroom', PS: 'Photoshop', 'LR+PS': 'Lightroom 和 Photoshop' }
const $$ = id => document.getElementById(id)
const getFile = (mode = 'normal', device = false) => {
  if (!U.doc && !valid(U.settings)) return
  U.importMode = mode
  const el = $$(
    mode === 'file'
      ? 'project'
      : mode === 'csv'
        ? 'roster'
        : mode === 'dir' || mode === 'linkdir'
          ? 'directory'
          : device
            ? 'deviceFiles'
            : 'input'
  )
  if (mode === 'normal' || mode === 'dir' || mode === 'link' || mode === 'linkdir')
    return requestFiles(el, mode, device)
  el.value = ''
  el.click()
}
const act = x => {
  try {
    let p = x?.()
    p?.catch?.(problem)
  } catch (e) {
    problem(e)
  }
}
function valid(s) {
  if (!/^\d{4}$/.test(s.year)) {
    problem('请输入四位年份')
    return false
  }
  if (!Number.isInteger(Number(s.target)) || +s.target < 1 || +s.target > 500) {
    problem('目标张数可填 1 到 500')
    return false
  }
  if (!s.weights.some(v => v)) {
    problem('请至少选一个题材')
    return false
  }
  s.target = +s.target
  return true
}
const fmt = n => (n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB')
const sized = (a, b) => a + ' × ' + b
function Btn({ icon: Icon, children, onClick, cls = '', title, active, disabled, ...props }) {
  return (
    <button
      type="button"
      class={cls + (active ? ' active' : '')}
      aria-label={title}
      title={title}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active === undefined ? undefined : !!active}
      {...props}
    >
      {Icon && <Icon size={19} strokeWidth={1.9} aria-hidden="true" />}
      {children}
    </button>
  )
}
function Icon({ icon, title, cls = '', ...props }) {
  return <Btn icon={icon} title={title} cls={'icon ' + cls} {...props} />
}
function Header() {
  let d = U.doc
  return (
    <header class="bar">
      <div class="barinner">
        <button class="brand" onClick={() => (d ? home() : scrollTo(0, 0))} title="年度影像首页">
          <img src={url('mark.svg', 'image/svg+xml')} width="38" height="38" alt="" />
          <b>年度影像</b>
        </button>
        {d ? (
          <div class="steps">
            <Btn active={d.stage === 'gallery'} onClick={() => changeStage('gallery')}>
              <span>选片</span>
            </Btn>
            <Btn active={d.stage === 'layout'} onClick={() => changeStage('layout')}>
              排版
            </Btn>
          </div>
        ) : (
          <span class="secure">
            <ShieldCheck size={16} />
            照片在本机处理
          </span>
        )}
        <div class="right">
          {!d && (
            <Btn icon={Clock3} cls="bare history" onClick={() => pane('history')}>
              草稿{U.list.length ? ' ' + U.list.length : ''}
            </Btn>
          )}
          {d && (
            <Btn icon={FolderOpen} cls="bare hide-small" onClick={() => home()}>
              首页
            </Btn>
          )}
          <Icon
            icon={d ? MoreHorizontal : CircleHelp}
            title={d ? '更多操作' : '使用帮助'}
            cls={d ? 'moreIcon' : ''}
            onClick={() => pane(d ? 'more' : 'help')}
          />
        </div>
      </div>
    </header>
  )
}
function NumberFields({ s, update }) {
  return (
    <div class="numfields">
      <label>
        <span>作品年份</span>
        <div class="stepper">
          <Icon
            icon={Minus}
            title="上一年"
            onClick={() => update({ year: String(clamp(+s.year - 1, 1000, 9999)) })}
          />
          <input
            aria-label="作品年份"
            inputMode="numeric"
            maxLength={4}
            value={s.year}
            onInput={e => update({ year: e.target.value.replace(/\D/g, '').slice(0, 4) })}
          />
          <Icon
            icon={Plus}
            title="下一年"
            onClick={() => update({ year: String(clamp(+s.year + 1, 1000, 9999)) })}
          />
        </div>
      </label>
      <label>
        <span>目标张数</span>
        <div class="stepper count">
          <input
            aria-label="目标张数"
            inputMode="numeric"
            maxLength={3}
            value={s.target}
            onInput={e => update({ target: e.target.value.replace(/\D/g, '').slice(0, 3) })}
          />
          <span>张</span>
        </div>
      </label>
    </div>
  )
}
function setCategory(s, i, update) {
  let weights = s.weights.slice()
  if (i === -1) weights = [30, 20, 20, 20, 10]
  else {
    weights[i] = weights[i] ? 0 : [30, 20, 20, 20, 10][i]
    if (!weights.some(Boolean)) {
      toast('至少保留一个题材')
      return
    }
  }
  update({ weights, deep: !!weights[0] && (s.deep || weights.slice(1).every(x => !x)) })
}
function Topics({ s, update, advanced = false }) {
  let full = s.weights.every(v => v > 0)
  const counts = allocations(s.weights, clamp(Math.round(s.target || 1), 1, 500))
  return (
    <>
      <div class="fieldtitle">
        <b>筛选题材</b>
        <div class="inline">
          <Btn cls="word" onClick={() => update({ weights: [30, 0, 0, 0, 0], deep: true })}>
            只选观鸟
          </Btn>
          <span class="hair"></span>
          <Btn cls="word" onClick={() => update({ weights: [0, 20, 20, 0, 0], deep: false })}>
            只选风光
          </Btn>
          <span class="hair"></span>
          <Btn cls="word" onClick={() => setCategory(s, -1, update)}>
            全选
          </Btn>
        </div>
      </div>
      {advanced ? (
        <div class="weights">
          {topics.map((t, i) => {
            let I = icons[i]
            return (
              <div class="weight" key={t}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!s.weights[i]}
                    onChange={() => setCategory(s, i, update)}
                  />
                  {t}
                </label>
                <input
                  class="flex"
                  aria-label={t + '比重'}
                  style={{ accentColor: tones[i] }}
                  type="range"
                  min="1"
                  max="70"
                  value={s.weights[i] || 1}
                  disabled={!s.weights[i]}
                  onInput={e => {
                    let w = s.weights.slice()
                    w[i] = Number(e.target.value)
                    update({ weights: w })
                  }}
                />
                <b>{counts[i]} 张</b>
              </div>
            )
          })}
          <small>拖动滑块分配名额。只在候选充足时选满，手动保留优先。</small>
        </div>
      ) : (
        <div class="topics">
          {topics.map((t, i) => (
            <Btn
              key={t}
              cls="topic"
              icon={icons[i]}
              onClick={() => setCategory(s, i, update)}
              active={!!s.weights[i]}
            >
              {t}
              {!!s.weights[i] && <Check size={14} strokeWidth={2.5} />}
            </Btn>
          ))}
          <Btn cls="topic tune" icon={SlidersHorizontal} onClick={() => pane('tune')}>
            调配额
          </Btn>
        </div>
      )}
      {advanced && (
        <>
          <Switch
            value={s.preferEdited !== false}
            onToggle={() => update({ preferEdited: s.preferEdited === false })}
            label="优先选择 LR / PS 修过的照片"
            sub="同一题材中，优先选有 Lightroom 或 Photoshop 记录的候选。保留手动勾选和排除，未检出记录的照片仍会参与。"
          />
          <Switch
            value={s.yearOnly}
            onToggle={() => update({ yearOnly: !s.yearOnly })}
            label="只推荐所选年份"
            sub="日期不明的照片仍会参加初选，跨年照片可手动加入。"
          />
          {!appleTouch && (
            <Switch
              value={s.folderJpeg !== false}
              onToggle={() => update({ folderJpeg: s.folderJpeg === false })}
              label="文件夹只读 JPEG"
              sub="扫描日期子目录时跳过其他格式。直接从相册选照片不受限制。"
            />
          )}
          {appleTouch && (
            <Switch
              value={s.quick !== false}
              onToggle={() => update({ quick: s.quick === false })}
              label="相册预览优先"
              sub="开启后优先用小图筛片，出图时缓存入选原片。关闭后逐张读取整份文件，尽量缓存所有原片。仅影响之后的相册导入。"
            />
          )}
          <Switch
            value={s.deep}
            disabled={!s.weights[0]}
            onToggle={() => update({ deep: !s.deep })}
            label="观鸟加强"
            sub={
              s.weights[0]
                ? '额外定位鸟的位置，首次约 18 MB，筛片会慢一些。'
                : '勾选观鸟题材后可用。'
            }
          />
        </>
      )}
    </>
  )
}
function Switch({ label, sub, value, onToggle, disabled }) {
  return (
    <button
      class="switch"
      role="switch"
      aria-checked={value}
      onClick={onToggle}
      disabled={disabled}
    >
      <span>
        <b>{label}</b>
        <small>{sub}</small>
      </span>
      <i class={value ? 'on' : ''}></i>
    </button>
  )
}
const pad = appleTouch && (/iPad/i.test(navigator.userAgent) || /Mac/.test(navigator.platform))
const deviceLocation = pad ? '我的 iPad' : '我的 iPhone'
const folderSupport = 'webkitdirectory' in document.createElement('input')
function deviceGuide(link = false) {
  if (!U.doc && !valid(U.settings)) return
  U.deviceLink = link
  pane('device')
}
function DeviceGuide() {
  const link = U.deviceLink
  return (
    <div class="stack deviceGuide">
      <div class="localIntro">
        <FolderOpen size={22} />
        <div>
          <b>读取已有文件</b>
          <p>支持 HEIC、JPEG 等图片。可选择文件夹或多选文件，自动跳过相同文件。</p>
        </div>
      </div>
      <p class="sub">照片还在系统相册里？直接从相册多选即可，无需先另存一份。</p>
      <div class="deviceActions">
        {folderSupport && (
          <Btn
            cls="primary"
            icon={FolderPlus}
            onClick={() => getFile(link ? 'linkdir' : 'dir', true)}
          >
            选择本机文件夹
          </Btn>
        )}
        <Btn
          cls={folderSupport ? 'secondary' : 'primary'}
          icon={FileUp}
          onClick={() => getFile(link ? 'link' : 'normal', true)}
        >
          多选文件
        </Btn>
        <small>
          出现系统菜单时，选「选取文件」。{folderSupport ? '本次文件夹导入也会读取 HEIC。' : ''}
        </small>
      </div>
      <Btn cls="word" onClick={() => getFile(link ? 'link' : 'normal')}>
        从相册多选
      </Btn>
    </div>
  )
}
function AppleBatches({ d }) {
  const r = U.report
  const pending = !!(d.batchPending || r?.more)
  return (
    <section class="batchBar" aria-label="分批导入">
      <div class="batchLine">
        <b>
          {!r || r.link
            ? '已导入 ' + d.photos.length + ' 张'
            : '本批新增 ' + r.added + ' 张' + (r.dupe ? ' · 去重 ' + r.dupe + ' 张' : '')}
        </b>
        {r && (
          <Btn cls="word" onClick={() => pane('report')}>
            导入记录
          </Btn>
        )}
      </div>
      <p>
        {pending
          ? '追加完成后可合并预选，保留手动选择。'
          : r?.quick
            ? r.paused
              ? '已保留处理完成的部分。'
              : '已自动处理 ' + r.batches + ' 批，按全部结果预选。'
            : '可一次多选，已有照片会保留。'}
      </p>
      <div class={'actions' + (pending ? ' three' : '')}>
        <Btn cls="secondary flex" icon={pending ? null : ImagePlus} onClick={() => getFile()}>
          再选一批
        </Btn>
        <Btn cls="secondary flex" icon={pending ? null : FolderOpen} onClick={() => deviceGuide()}>
          从文件导入
        </Btn>
        {pending && (
          <Btn cls="primary flex" onClick={() => (d.plan ? pane('tune') : runSuggest(d.settings))}>
            合并预选
          </Btn>
        )}
      </div>
    </section>
  )
}
function Start() {
  const s = settings(),
    update = patch => {
      Object.assign(s, patch)
      draw()
    }
  const interrupted = U.recovery && U.list.find(r => r.id === U.recovery.id)
  return (
    <main class="start">
      <div class="intro">
        <div>
          <h1>新建年度拼图</h1>
          <p>照片在本机筛选，按色彩和画幅自动排版。</p>
        </div>
        {U.list.length > 0 && (
          <Btn icon={Clock3} cls="secondary latest" onClick={() => openDoc(U.list[0].id)}>
            继续 {U.list[0].year} · 已选 {U.list[0].chosen} 张
          </Btn>
        )}
      </div>
      {U.recovery && (
        <div class="notice recovery" role="status">
          <div>
            <b>上次导入中断了</b>
            <p>
              {U.recovery.phase === 'wait'
                ? '页面重新加载前，系统还没交回照片。'
                : '页面重新加载时，导入还没有结束。'}
              {interrupted
                ? '草稿中已有 ' +
                  interrupted.count +
                  ' 张。打开后可点「添加」继续，重复照片会自动跳过。'
                : appleTouch
                  ? '可以重新选择这批照片，收到后会自动分批。'
                  : '可以先选少量照片，导入后再点「添加」。'}
            </p>
          </div>
          {interrupted && (
            <Btn cls="secondary" onClick={() => openDoc(interrupted.id)}>
              继续草稿
            </Btn>
          )}
          <Icon
            icon={X}
            title="关闭中断提示"
            onClick={() => {
              U.recovery = null
              draw()
            }}
          />
        </div>
      )}
      <div class="homegrid">
        <div class="show">
          <button class="cover" onClick={() => pane('cover')} aria-label="放大查看 2026 年度鸟图">
            <img
              src={url('showcase.jpg', 'image/jpeg')}
              width="1400"
              height="1400"
              alt="2026 年度鸟图，166 张照片组成的正方形拼图，嵌入蓝绿到金黄的年份"
            />
            <span>
              <Maximize2 size={16} />
            </span>
          </button>
          <div class="sampleline">
            <div>
              <b>2026 年度鸟图</b>
              <span class="samplemeta">166 张 · 1∶1</span>
              <div class="covertones" aria-hidden="true">
                {['#4F5C9A', '#80968A', '#9EB863', '#BCBC61', '#E39E46'].map(t => (
                  <i key={t} style={{ background: t }} />
                ))}
              </div>
            </div>
            <Btn cls="secondary" icon={Play} onClick={() => openDoc(null, 'demo')}>
              体验排版
            </Btn>
          </div>
        </div>
        <section class="setup">
          <NumberFields s={s} update={update} />
          <Topics s={s} update={update} />
          <div class="pref">
            <label>
              <input
                type="checkbox"
                checked={s.deep}
                disabled={!s.weights[0]}
                onChange={() => update({ deep: !s.deep })}
              />
              观鸟加强
            </label>
            <label title="优先选择有 Lightroom 或 Photoshop 记录的候选">
              <input
                type="checkbox"
                checked={s.preferEdited !== false}
                onChange={() => update({ preferEdited: s.preferEdited === false })}
              />
              LR / PS 优先
            </label>
          </div>
          {appleTouch && (
            <div class="appleTip">
              <b>{s.quick !== false ? '相册多选，自动分批筛片' : '相册多选，逐张读取原片'}</b>
              <p>选好后点一次「完成」。iCloud 可能先准备整批照片，返回网页后自动开始。</p>
            </div>
          )}
          <div class="actions">
            <Btn cls="primary flex" icon={ImagePlus} onClick={() => getFile()}>
              选择照片
            </Btn>
            {appleTouch ? (
              <Btn cls="secondary flex" icon={FolderOpen} onClick={() => deviceGuide()}>
                从文件导入
              </Btn>
            ) : (
              <Btn cls="secondary dir" icon={FolderPlus} onClick={() => getFile('dir')}>
                选择文件夹
              </Btn>
            )}
          </div>
          <p class="sub">
            相册支持 JPEG、HEIC 等。
            {!appleTouch && (s.folderJpeg !== false ? '文件夹只读 JPEG。' : '文件夹读取多种格式。')}
            {embedded || desktopHost ? '识别模型已内置。' : '首次约 20 MB。'}
          </p>
          {!appleTouch && (
            <>
              <p class="phoneBatch">照片多时可先选少量，再点「添加」分批导入。</p>
              <p class="dropText">
                <FolderPlus size={15} />
                可将文件夹拖到此页，直接扫描子目录。
              </p>
            </>
          )}
          <p class="tiny-note">
            {appleTouch && s.quick !== false
              ? '先看预览，出图时读取入选原片。请保持页面打开，刷新后可能需要重新关联原片。'
              : '草稿仅存本机，缓存预览和最多 512 MB 原片，可手动清除。'}
          </p>
        </section>
      </div>
      <div class="startfoot">
        <Btn icon={Share2} cls="bare" onClick={() => pane('shareApp')}>
          分享应用
        </Btn>
        <Btn icon={FileUp} cls="bare" onClick={() => getFile('file')}>
          载入工程
        </Btn>
        <Btn
          icon={U.cache === 'ready' ? CircleCheck : WifiOff}
          cls="bare"
          onClick={() => (U.cache === 'ready' ? pane('help') : offline())}
        >
          {U.cache === 'ready' ? '已支持离线' : '准备离线使用'}
        </Btn>
      </div>
    </main>
  )
}
function Tune() {
  const d = U.doc
  const [s, set] = useState({ ...settings() }),
    update = patch => set(t => ({ ...t, ...patch }))
  const apply = any => {
    if (!valid(s)) return
    if (!d) {
      Object.assign(U.settings, s)
      closeSheet()
      return
    }
    const recount = () => {
      d.plan = null
      U.undo = []
      U.redo = []
      runSuggest(s, any)
    }
    if (d.plan)
      ask(
        '重新预选照片？',
        '手动勾选和排除会保留，当前排版会重新生成。可先在更多菜单中保存工程。',
        recount,
        '重新预选'
      )
    else recount()
  }
  return (
    <>
      <NumberFields s={s} update={update} />
      <Topics s={s} update={update} advanced />
      {d && s.deep && d.photos.some(p => !p.deep) && (
        <p class="notice">
          部分照片尚未做观鸟加强。应用后点「更多操作」里的「重新识别」来更新定位。
        </p>
      )}
      <div class="actions">
        <Btn cls="primary flex" icon={Check} onClick={() => apply(false)}>
          {d ? '重新预选' : '应用设置'}
        </Btn>
        {d && (
          <Btn cls="secondary" onClick={() => apply(true)}>
            允许跨类补足
          </Btn>
        )}
      </div>
      {d && <p class="sub">补足时可从已勾选题材的其他类别和待确认照片中补位。仍会避开相似连拍。</p>}
    </>
  )
}

function filterList() {
  const d = U.doc,
    s = d.settings,
    f = U.filters
  const counts = new Map()
  for (const p of d.photos) counts.set(p.group, (counts.get(p.group) || 0) + 1)
  const cats = [0, 0, 0, 0, 0]
  let a = d.photos.filter(p => {
    if (f.tab === 'selected' && !p.chosen) return false
    if (f.tab === 'main' && !eligible(p, s)) return false
    if (f.tab === 'edited' && !p.editor) return false
    if (f.editor && (f.editor === 'none' ? !!p.editor : !p.editor?.includes(f.editor))) return false
    if (f.tab === 'weak' && !attention(p, s)) return false
    if (f.tab === 'flag' && !p.flag) return false
    if (f.tab === 'burst' && counts.get(p.group) < 2) return false
    if (f.tab === 'other' && p.labels.length) return false
    if (f.tab === 'missing' && !p.missing) return false
    if (
      f.query &&
      !(p.name + ' ' + p.date + ' ' + (p.note || ''))
        .toLowerCase()
        .includes(f.query.toLowerCase().trim())
    )
      return false
    if (
      (f.orientation === 'tall' && p.ar >= 1) ||
      (f.orientation === 'wide' && p.ar <= 1) ||
      (f.orientation === 'square' && Math.abs(p.ar - 1) > 0.08)
    )
      return false
    if (f.band >= 0 && p.band !== f.band) return false
    p.labels.forEach(i => cats[i]++)
    return f.category === -1 || p.labels.includes(f.category)
  })
  if (f.order === 'date') a.sort(compareShots)
  if (f.order === 'tone') a.sort((x, y) => x.axis - y.axis)
  if (f.order === 'quality') a.sort((x, y) => y.quality - x.quality)
  if (f.order === 'new') a.reverse()
  if (f.tab === 'burst') a.sort((x, y) => x.group.localeCompare(y.group))
  return { a, counts, cats }
}
function DateNavigation({ f, s, index, change, total, groups, byTime }) {
  const { months, days, items, timed } = index
  const expandable = byTime && groups.length > 0,
    anyOpen = groups.some(g => !g.closed)
  const switchMonth = month => change({ month, day: '', order: 'date' })
  const setFold = () => {
    f.fold = anyOpen ? 'closed' : 'open'
    f.overrides.clear()
    draw()
  }
  if (![...months.keys()].some(k => k !== '?') && !f.day && !f.month) return null
  const monthList = [...months.keys()].sort(),
    dayList = [...days.keys()].sort()
  const hourMode = f.by === 'session'
  return (
    <div class="dateNav" aria-label="按拍摄时间浏览">
      {(monthList.length > 1 || f.month) && (
        <div class="monthScroll scroll">
          <Btn active={!f.month} onClick={() => switchMonth('')}>
            全年 <span>{total}</span>
          </Btn>
          {monthList.map(k => (
            <Btn
              key={k}
              active={f.month === k}
              onClick={() => switchMonth(k)}
              title={monthTitle(k) + '，' + months.get(k) + ' 张'}
            >
              {k === '?'
                ? '未标日期'
                : (k.slice(0, 4) !== String(s.year) ? k.slice(0, 4) + ' / ' : '') +
                  Number(k.slice(5)) +
                  ' 月'} <span>{months.get(k)}</span>
            </Btn>
          ))}
        </div>
      )}
      <div class="timeRow">
        <label class="when">
          <CalendarDays size={17} />
          <select
            aria-label="筛选拍摄日"
            value={f.day}
            disabled={!days.size && !f.day}
            onChange={e =>
              change({ day: e.target.value, order: 'date', by: f.by === 'month' ? 'day' : f.by })
            }
          >
            <option value="">{!days.size ? '未标日期' : '全部 ' + days.size + ' 天'}</option>
            {f.day && !days.has(f.day) && <option value={f.day}>{dateTitle(f.day)} · 0 张</option>}
            {dayList.map(k => (
              <option key={k} value={k}>
                {k.slice(0, 4) !== String(s.year) ? k.slice(0, 4) + ' 年 ' : ''}
                {Number(k.slice(5, 7))} 月 {Number(k.slice(8))} 日 · {days.get(k)} 张
              </option>
            ))}
          </select>
        </label>
        <select
          class="groupBy"
          aria-label="时间分组"
          value={byTime ? f.by : 'none'}
          onChange={e =>
            change({
              by: e.target.value,
              order: 'date',
              day: e.target.value === 'month' ? '' : f.day,
            })
          }
        >
          {!byTime && (
            <option disabled value="none">
              时间分组
            </option>
          )}
          <option value="month">按月</option>
          <option value="day">按天</option>
          <option value="session" disabled={!timed && !hourMode}>
            按场次
          </option>
        </select>
        {expandable && (
          <Btn cls="word foldAll" icon={anyOpen ? Minimize2 : Maximize2} onClick={setFold}>
            {anyOpen ? '全部收起' : '全部展开'}
          </Btn>
        )}
      </div>
      {hourMode && byTime && (
        <p class="sessionTip">
          同一天间隔 90 分钟另起一组。{timed < items.length ? '没有时刻的照片单列。' : ''}
        </p>
      )}
    </div>
  )
}

function Gallery() {
  const d = U.doc,
    arr = d.photos,
    s = d.settings,
    f = U.filters,
    n = picked().length
  const { a: base, counts, cats } = filterList()
  const index = calendar(base, f.month, f.day),
    a = index.items
  const byTime =
    f.order === 'date' && f.tab !== 'burst' && (index.days.size > 0 || !!f.month || !!f.day)
  const [options, open] = useState(false)
  const missingCount = missing().length,
    waitingChosen = arr.filter(p => p.chosen && p.missing).length
  const editedCount = arr.filter(p => p.editor).length
  const needMeta = d.demo ? 0 : arr.filter(p => p.metaVer !== META).length
  const change = patch => {
    if (patch.tab && patch.tab !== f.tab) {
      f.month = ''
      f.day = ''
      if (patch.tab === 'edited') f.editor = ''
    }
    Object.assign(f, patch, { limit: 120, fold: 'auto' })
    f.overrides.clear()
    f.sizes.clear()
    draw()
  }
  const tabs = [
    ['selected', '已选', n],
    ['main', '题材匹配', arr.filter(p => eligible(p, s)).length],
    ['weak', '待确认', arr.filter(p => attention(p, s)).length],
    ['all', '全部', arr.length],
    ['burst', '相似', arr.filter(p => counts.get(p.group) > 1).length],
    ['other', '未分类', arr.filter(p => !p.labels.length).length],
    ['flag', '稍后看', arr.filter(p => p.flag).length],
  ]
  if (editedCount) tabs.splice(4, 0, ['edited', 'LR / PS', editedCount])
  if (missingCount) tabs.push(['missing', '缺原片', missingCount])
  const groups = []
  if (byTime) {
    let offset = 0
    for (const g of timeGroups(a, f.by)) {
      g.closed =
        f.overrides.get(g.key) ?? (f.fold === 'closed' || (f.fold === 'auto' && offset >= f.limit))
      const room = offset < f.limit ? f.limit - offset : f.limit
      g.size = f.sizes.get(g.key) || Math.min(g.rows.length, Math.max(room, 12))
      offset += g.rows.length
      groups.push(g)
    }
  } else {
    const other = new Map()
    for (const p of a.slice(0, f.limit)) {
      const k =
        f.tab === 'burst'
          ? '同组 · ' + dateTitle(p.date) + ' / ' + p.group.slice(-5)
          : f.order === 'date'
            ? dateTitle(p.date)
            : f.order === 'tone'
              ? bands[p.band]
              : f.order === 'new'
                ? '最近添加'
                : '画质优先'
      if (!other.has(k)) other.set(k, [])
      other.get(k).push(p)
    }
    for (const [title, rows] of other) groups.push({ title, key: title, rows, size: rows.length })
  }
  const toggle = g => {
    f.overrides.set(g.key, !g.closed)
    draw()
  }
  function batch(list, value, hidden = false) {
    const go = () => {
      for (const p of list) {
        p.chosen = value
        p.mark = value ? 'yes' : 'no'
      }
      saveSoon()
      draw()
    }
    if (
      hidden ||
      list.length > 12 ||
      list.some(p => (p.mark === 'yes' && !value) || (p.mark === 'no' && value))
    )
      ask(
        value ? '加入这组照片？' : '取消勾选这组照片？',
        '会修改本组内符合筛选条件的全部 ' +
          list.length +
          ' 张照片，包括未展开的照片。仅更改选片记录。',
        go
      )
    else go()
  }
  function view(p, siblings = false) {
    U.viewer = siblings ? arr.filter(t => t.group === p.group) : a
    U.current = p
    pane('photo')
  }
  const sum = arr.filter(p => p.mark === 'yes').length
  const passed = arr.filter(p => p.chosen && attention(p, s)).length
  return (
    <main class="gallery work">
      <div class="workhead">
        <div>
          <h1>
            {s.year} · {d.demo ? '封面体验' : '选片'}
          </h1>
          <p>
            {arr.length} 张照片　目标 {s.target} 张{sum ? '　手动保留 ' + sum + ' 张' : ''}
          </p>
        </div>
        <div class="inline">
          <Btn icon={SlidersHorizontal} cls="secondary" onClick={() => pane('tune')}>
            预选设置
          </Btn>
          {!d.demo && (
            <Btn icon={Plus} title="添加照片" cls="primary small" onClick={() => getFile()}>
              <span>添加</span>
            </Btn>
          )}
        </div>
      </div>
      {appleTouch && !d.demo && <AppleBatches d={d} />}
      {!appleTouch && U.report?.more && (
        <div class="notice importSummary">
          <span>已保留上次选择。分批添加完成后，可对全部 {arr.length} 张一起预选。</span>
          <Btn cls="word" onClick={() => (d.plan ? pane('tune') : runSuggest(s))}>
            合并预选
          </Btn>
        </div>
      )}
      {!appleTouch && U.report?.done >= 100 && !U.report.link && !U.report.more && (
        <div class="notice importSummary">
          <span>
            {U.report.paused ? '已停止' : '处理完成'} · {countLabel(U.report.done)} 张 · 本次匹配 {countLabel(U.report.matched)} 张 · 用时 {timeLabel(U.report.duration)}
          </span>
          <Btn cls="word" onClick={() => pane('report')}>
            导入记录
          </Btn>
        </div>
      )}
      {d.demo && (
        <div class="notice">
          这里使用封面预览，调整不会更改原作。
          <Btn cls="word" onClick={() => home(true)}>
            新建作品
          </Btn>
        </div>
      )}
      {d.temp && (
        <div class="notice warning">
          浏览器存储空间不足，建议及时另存工程。
          <Btn cls="word" onClick={pack}>
            保存工程
          </Btn>
        </div>
      )}
      {(missingCount > 0 || needMeta > 0) && (
        <div class={'notice relink' + (waitingChosen || needMeta ? ' warning' : '')}>
          <div>
            {!!missingCount && (
              <span>
                {waitingChosen
                  ? '已选照片中有 ' + waitingChosen + ' 张需要补齐原片。'
                  : n
                    ? '已选原片齐全，可以直接出图。另有 ' + missingCount + ' 张只有预览。'
                    : missingCount + ' 张只保留了预览。'}
              </span>
            )}
            {!!needMeta && <span>旧草稿有 {needMeta} 张可补读拍摄时间和修图记录。</span>}
            {(!!waitingChosen || !!needMeta) && <span>重新关联会保留选片和排版。</span>}
          </div>
          <div class="inline">
            <Btn cls="word" onClick={() => getFile('link')}>
              补齐原片
            </Btn>
            <Btn cls="word" onClick={() => (appleTouch ? deviceGuide(true) : getFile('linkdir'))}>
              {appleTouch ? '从文件补齐' : '关联原文件夹'}
            </Btn>
          </div>
        </div>
      )}
      {!d.demo &&
        !missingCount &&
        n < s.target &&
        n < arr.length &&
        !(appleTouch && d.batchPending) && (
          <div class="notice">
            <span>距离目标还差 {s.target - n} 张，可手动补选或调整题材配额。</span>
            <Btn cls="word" onClick={() => pane('tune')}>
              调整配额
            </Btn>
          </div>
        )}
      <div class="filterbox">
        <div class="tabrow">
          <div class="scroll">
            {tabs.map(([k, t, count]) => (
              <Btn
                key={k}
                cls="tab"
                active={k === f.tab}
                onClick={() => change({ tab: k, category: -1 })}
              >
                {t} <span>{count}</span>
              </Btn>
            ))}
          </div>
          <Icon
            icon={Search}
            title="搜索与筛选"
            active={
              options || !!f.editor || f.query !== '' || f.orientation !== 'all' || f.band >= 0
            }
            onClick={() => open(!options)}
          />
        </div>
        {options && (
          <div class="filterfields">
            <input
              aria-label="搜索照片"
              class="flex"
              value={f.query}
              type="search"
              placeholder="文件名、日期或备注"
              onInput={e => change({ query: e.target.value })}
            />
            <select
              aria-label="按画幅筛选"
              value={f.orientation}
              onChange={e => change({ orientation: e.target.value })}
            >
              <option value="all">全部画幅</option>
              <option value="wide">横幅</option>
              <option value="tall">竖幅</option>
              <option value="square">近方形</option>
            </select>
            <select
              aria-label="按色彩筛选"
              value={f.band}
              onChange={e => change({ band: +e.target.value })}
            >
              <option value="-1">全部颜色</option>
              {bands.map((b, i) => (
                <option value={i}>{b}</option>
              ))}
            </select>
            {!d.demo && (
              <select
                aria-label="修图记录"
                value={f.editor}
                onChange={e =>
                  change({
                    editor: e.target.value,
                    ...(f.tab === 'edited' && e.target.value === 'none' ? { tab: 'all' } : {}),
                  })
                }
              >
                <option value="">全部修图状态</option>
                <option value="LR">Lightroom</option>
                <option value="PS">Photoshop</option>
                <option value="none">未检出记录</option>
              </select>
            )}
            <select
              aria-label="排序方式"
              value={f.order}
              onChange={e => change({ order: e.target.value })}
            >
              <option value="date">拍摄日期</option>
              <option value="tone">冷暖色序</option>
              <option value="quality">画质优先</option>
              <option value="new">最近添加</option>
            </select>
            <Btn cls="word" onClick={() => resetFilter(f.tab)}>
              重置
            </Btn>
          </div>
        )}
        {!options && f.editor && (
          <Btn cls="word editReset" icon={X} onClick={() => change({ editor: '' })}>
            清除筛选 · {editorNames[f.editor] || '未检出记录'}
          </Btn>
        )}
        <div class="scroll categoryrow">
          <Btn active={f.category < 0} onClick={() => change({ category: -1 })}>
            全部题材
          </Btn>
          {topics.map((t, i) => (
            <Btn active={f.category === i} onClick={() => change({ category: i })}>
              <i style={{ background: tones[i] }}></i>
              {t} {cats[i]}
            </Btn>
          ))}
        </div>
      </div>
      {f.tab !== 'burst' && (
        <DateNavigation
          f={f}
          s={s}
          index={index}
          change={change}
          total={base.length}
          groups={groups}
          byTime={byTime}
        />
      )}
      {a.length === 0 && (
        <div class="empty">
          <Images size={34} />
          <h3>此筛选条件下没有照片</h3>
          <p>所有成功导入的照片都可以在「全部」里找回。</p>
          <Btn cls="secondary" onClick={() => resetFilter('all')}>
            查看全部
          </Btn>
        </div>
      )}
      {groups.map(g => {
        const { key, title, rows, closed, size, range } = g
        const visible = closed ? [] : rows.slice(0, size)
        return (
          <section class={'day' + (closed ? ' collapsed' : '')} key={key}>
            <div class="daytitle">
              {byTime ? (
                <h3 class="groupLabel">
                  <button type="button" aria-expanded={!closed} onClick={() => toggle(g)}>
                    <ChevronDown size={18} />
                    <span class="eventTitle">
                      {title}
                      {range && <small>{range}</small>}
                    </span>
                    <span class="dayCount">
                      {rows.length} 张{g.picked > 0 && <small>已选 {g.picked}</small>}
                    </span>
                    {closed && (
                      <span class="foldPreview" aria-hidden="true">
                        {rows
                          .filter(p => p.src)
                          .slice(0, 3)
                          .map(p => (
                            <img loading="lazy" src={p.src} alt="" />
                          ))}
                      </span>
                    )}
                  </button>
                </h3>
              ) : (
                <>
                  <h3>{title}</h3>
                  <span>{rows.length} 张</span>
                </>
              )}
              <Btn
                cls="word"
                onClick={() =>
                  batch(rows, !rows.every(p => p.chosen), !!closed || size < rows.length)
                }
              >
                {rows.every(p => p.chosen) ? '取消本组' : '全选本组'}
              </Btn>
            </div>
            {!closed && (
              <div class="photos">
                {visible.map(p => (
                  <article class={'tile' + (p.chosen ? ' chosen' : '')} key={p.id}>
                    <button class="photo" aria-label={'查看 ' + p.name} onClick={() => view(p)}>
                      {p.src ? (
                        <img src={p.src} loading="lazy" decoding="async" alt={p.name} />
                      ) : (
                        <Picture />
                      )}
                    </button>
                    <button
                      class="tick"
                      aria-label={(p.chosen ? '取消选择 ' : '选用 ') + p.name}
                      aria-pressed={p.chosen}
                      onClick={() => choose(p, !p.chosen)}
                    >
                      <span>{p.chosen && <Check size={16} strokeWidth={3} />}</span>
                    </button>
                    {counts.get(p.group) > 1 && (
                      <button class="group-count" title="同组对比" onClick={() => view(p, true)}>
                        <Images size={13} />
                        {counts.get(p.group)}
                      </button>
                    )}
                    <div class="tilefoot">
                      <span>
                        {p.editor && (
                          <i
                            class={'editBadge ' + (p.editor === 'LR' ? 'lr' : 'ps')}
                            title={editorNames[p.editor]}
                          >
                            {p.editor}
                          </i>
                        )}
                        {p.labels.map(i => topics[i]).join(' · ') || '未分类'}
                      </span>
                      {(p.missing || p.flag || attention(p, s)) && (
                        <span class="warn">
                          {p.missing ? '缺原片' : p.flag ? '稍后看' : <CircleAlert size={16} />}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
            {!closed && size < rows.length && (
              <div class="loadmore">
                <Btn
                  cls="secondary"
                  onClick={() => {
                    f.sizes.set(key, size + 120)
                    draw()
                  }}
                >
                  本组再看 {Math.min(rows.length - size, 120)} 张
                </Btn>
              </div>
            )}
          </section>
        )
      })}
      {!byTime && a.length > f.limit && (
        <div class="loadmore">
          <Btn
            cls="secondary"
            onClick={() => {
              f.limit += 120
              draw()
            }}
          >
            再看 {Math.min(a.length - f.limit, 120)} 张
          </Btn>
        </div>
      )}
      <div class="dock">
        <div class="dockinner">
          <button
            class="total"
            onClick={() => {
              resetFilter()
              scrollTo(0, 0)
            }}
          >
            <b>已选 {n} 张</b>
            <small>
              {n > 500
                ? '每张拼图最多 500 张'
                : passed
                  ? '其中 ' + passed + ' 张待确认'
                  : n > s.target
                    ? '超过目标 ' + (n - s.target) + ' 张'
                    : '点照片看大图'}
            </small>
          </button>
          <div class="inline">
            <Btn cls="secondary" disabled={!n || n > 500} onClick={() => changeStage('layout')}>
              预览微调
            </Btn>
            <Btn cls="primary" icon={Download} onClick={output} disabled={!n || n > 500}>
              直接出图
            </Btn>
          </div>
        </div>
      </div>
    </main>
  )
}
function Viewer() {
  const p = U.current,
    d = U.doc,
    index = U.viewer.indexOf(p)
  const [large, set] = useState(''),
    [zoom, z] = useState(false),
    point = useRef(null)
  const [pos, move] = useState({ x: 0.5, y: 0.5 })
  function next(i) {
    if (U.viewer[i]) {
      U.current = U.viewer[i]
      draw()
    }
  }
  useEffect(() => {
    let view,
      aborted = false
    set('')
    if (!p.missing && (!p.previewFirst || zoom))
      photoFile(d, p)
        .then(f => (f ? decode(f) : null))
        .then(v => {
          if (aborted) v?.close()
          else if (v) {
            view = v
            set(v.src)
          }
        })
        .catch(() => {})
    return () => {
      aborted = true
      view?.close()
    }
  }, [p.id, p.previewFirst && zoom])
  useEffect(() => {
    const keys = e => {
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return
      if (e.key === 'ArrowRight') next(index + 1)
      if (e.key === 'ArrowLeft') next(index - 1)
      if (e.code === 'Space') {
        e.preventDefault()
        choose(p, !p.chosen)
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [p.id])
  const others = d.photos.filter(item => item.group === p.group)
  const shot = p.date ? [p.date, p.time].filter(Boolean).join(' ') : '未标日期'
  const note = [
    shot,
    p.date && p.source ? '来自' + p.source : '',
    p.editor
      ? editorNames[p.editor] + ' 记录'
      : d.demo
        ? ''
        : p.metaVer === META
          ? '未检出 LR / PS 记录'
          : '待补读拍摄信息',
    sized(p.w, p.h),
    bands[p.band],
  ]
    .filter(Boolean)
    .join('　')
  return (
    <div class="viewer">
      <div class="fulltop">
        <Icon icon={X} title="关闭大图" onClick={closeSheet} />
        <b>
          {index + 1} / {U.viewer.length}
        </b>
        <Icon
          icon={Bookmark}
          active={!!p.flag}
          title="稍后看"
          onClick={() => {
            p.flag = !p.flag
            saveSoon()
            draw()
          }}
        />
      </div>
      <div
        class="viewbox"
        onPointerDown={e => {
          point.current = [e.clientX, e.clientY]
          e.currentTarget.setPointerCapture?.(e.pointerId)
        }}
        onPointerMove={e => {
          if (!zoom || !point.current) return
          const r = e.currentTarget.getBoundingClientRect()
          move({
            x: clamp((e.clientX - r.left) / r.width),
            y: clamp((e.clientY - r.top) / r.height),
          })
        }}
        onPointerUp={e => {
          if (!point.current) return
          const dx = e.clientX - point.current[0],
            dy = e.clientY - point.current[1]
          if (!zoom && Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy))
            next(index + (dx < 0 ? 1 : -1))
          else if (Math.abs(dx) + Math.abs(dy) < 9) {
            const r = e.currentTarget.getBoundingClientRect()
            move({
              x: clamp((e.clientX - r.left) / r.width),
              y: clamp((e.clientY - r.top) / r.height),
            })
            z(!zoom)
          }
          point.current = null
        }}
        onPointerCancel={() => {
          point.current = null
        }}
      >
        {large || p.src ? (
          <img
            src={large || p.src}
            alt={p.name}
            draggable={false}
            style={{
              transform: zoom ? 'scale(2.5)' : 'none',
              transformOrigin: pos.x * 100 + '% ' + pos.y * 100 + '%',
            }}
          />
        ) : (
          <span>请先补齐原片</span>
        )}
      </div>
      <div class="viewerpanel">
        {others.length > 1 && (
          <div class="burstrow scroll">
            <b>同组</b>
            {others.map(q => (
              <button
                title={q.name}
                class={p === q ? 'highlight' : ''}
                onClick={() => {
                  if (!U.viewer.includes(q)) U.viewer = others
                  U.current = q
                  draw()
                }}
              >
                <img src={q.src} alt={q.name} />
                {q.chosen && <Check size={13} />}
              </button>
            ))}
          </div>
        )}
        <div class="filename">{p.name}</div>
        <p>
          {p.previewFirst && !p.missing && !large && !zoom ? '点图放大查看原片　' : ''}
          {note}
          {'　'}
          {p.box
            ? '已定位鸟类'
            : p.unknown
              ? '尚未识别'
              : p.weak
                ? '题材待确认'
                : p.manual
                  ? '标签已修改'
                  : ''}
          {crossYear(p, d.settings) ? ' · 跨年' : ''}
          {p.quality < 0.27 ? ' · 检查细节' : ''}
        </p>
        <div class="scroll viewerLabels">
          {topics.map((t, i) => (
            <Btn
              active={p.labels.includes(i)}
              onClick={() => {
                p.labels = p.labels.includes(i) ? p.labels.filter(k => k !== i) : [...p.labels, i]
                p.manual = true
                p.unknown = false
                p.weak = false
                saveSoon()
                draw()
              }}
            >
              {t}
            </Btn>
          ))}
        </div>
        <div class="notes">
          <input
            aria-label="照片备注"
            placeholder="添加备注，例如鸟种、地点…"
            value={p.note || ''}
            maxLength={180}
            onInput={e => {
              p.note = e.target.value
              saveSoon()
            }}
          />
        </div>
        <div class="actions">
          <Icon
            icon={ChevronLeft}
            title="上一张"
            disabled={index <= 0}
            onClick={() => next(index - 1)}
          />
          <Btn
            cls="flex primary"
            icon={p.chosen ? Check : Plus}
            onClick={() => choose(p, !p.chosen)}
          >
            {p.chosen ? '已选 · 点此取消' : '加入拼图'}
          </Btn>
          <Icon
            icon={ChevronRight}
            title="下一张"
            disabled={index >= U.viewer.length - 1}
            onClick={() => next(index + 1)}
          />
        </div>
      </div>
    </div>
  )
}
function Layout() {
  const d = U.doc,
    s = d.settings,
    plan = d.plan,
    index = U.frame,
    f = plan.frames[index]
  const map = new Map(d.photos.map(p => [p.id, p])),
    p = f ? map.get(f.id) : null
  const [zoom, setZoom] = useState(1),
    screen = useRef(null)
  const [W, H] = dimensions(s)
  function click(e) {
    let r = e.currentTarget.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = (e.clientY - r.top) / r.height
    const j = plan.frames.findIndex(t => x >= t.x && y >= t.y && x < t.x + t.w && y < t.y + t.h)
    if (j < 0) {
      if (U.swap === null) pane('palette')
      return
    }
    chooseFrame(j)
  }
  const list = plan.frames.filter(q => risk(q, map.get(q.id), plan.ratio))
  function scale(next) {
    let a = screen.current,
      px = (a.scrollLeft + a.clientWidth * 0.5) / (a.scrollWidth || 1),
      py = (a.scrollTop + a.clientHeight * 0.5) / (a.scrollHeight || 1)
    if (f) {
      px = f.x + f.w * 0.5
      py = f.y + f.h * 0.5
    }
    setZoom(next)
    requestAnimationFrame(() => {
      a.scrollLeft = px * a.scrollWidth - a.clientWidth * 0.5
      a.scrollTop = py * a.scrollHeight - a.clientHeight * 0.5
    })
  }
  const shape = s.ratio.join('∶'),
    missingNum = picked().filter(q => q.missing).length
  const back = () => {
    U.frame = -1
    U.swap = null
    draw()
  }
  return (
    <main class="work layout">
      <div class="workhead">
        <div>
          <h1>
            {s.year} · {d.demo ? '封面排版' : '排版'}
          </h1>
          <p>
            {plan.frames.length} 张　{sized(W, H)} 像素
            {list.length ? (
              <span class="desktop">
                {'　'}
                {list.length} 张建议复核
              </span>
            ) : null}
          </p>
        </div>
        <div class="inline">
          <Icon icon={Undo2} title="撤销" onClick={() => undo()} disabled={!U.undo.length} />
          <Icon icon={Redo2} title="重做" onClick={() => undo(true)} disabled={!U.redo.length} />
        </div>
      </div>
      {!!missingNum && (
        <p class="notice warning">
          有 {missingNum} 张已选照片缺少原片。
          <Btn cls="word" onClick={() => getFile('link')}>
            补齐原片
          </Btn>
        </p>
      )}
      <div class="desk">
        <div class="art">
          <div class="stage" ref={screen}>
            <div class="stageInner" style={{ '--zoom': zoom, '--ratio': plan.ratio }}>
              {U.preview ? (
                <button class="artboard" aria-label="拼图预览，点选照片微调" onClick={click}>
                  <img src={U.preview} alt={s.year + ' 年度影像拼图'} draggable={false} />
                  {f && (
                    <div
                      class="outline"
                      style={{
                        left: f.x * 100 + '%',
                        top: f.y * 100 + '%',
                        width: f.w * 100 + '%',
                        height: f.h * 100 + '%',
                      }}
                    />
                  )}
                  {plan.frames
                    .filter(o => o.locked)
                    .map(o => (
                      <div class="tinylock" style={{ left: o.x * 100 + '%', top: o.y * 100 + '%' }}>
                        <LockKeyhole size={12} />
                      </div>
                    ))}
                </button>
              ) : (
                <div class="loading">正在生成预览…</div>
              )}
            </div>
          </div>
          <div class="zoombar">
            <span>
              {U.rendering
                ? '正在刷新预览…'
                : U.swap !== null
                  ? '选择另一张照片交换位置'
                  : f
                    ? '已选中第 ' + (index + 1) + ' 格'
                    : '点照片微调，点年份调配色'}
            </span>
            <div class="inline">
              <Icon
                icon={ZoomOut}
                title="缩小预览"
                onClick={() => scale(Math.max(1, zoom / 2))}
                disabled={zoom <= 1}
              />
              <button class="word zoomnum" onClick={() => scale(1)}>
                {Math.round(zoom * 100)}%
              </button>
              <Icon
                icon={ZoomIn}
                title="放大预览"
                onClick={() => scale(Math.min(4, zoom * 2))}
                disabled={zoom >= 4}
              />
            </div>
          </div>
        </div>
        <aside class="tools">
          {p ? (
            <div class="framebox">
              <div class="selectedhead">
                <img src={p.src} alt="" />
                <div>
                  <b>{p.name}</b>
                  <small>
                    {sized(p.w, p.h)}
                    {'　'}
                    {p.fit ? '完整显示' : risk(f, p, plan.ratio) ? '请复核裁切' : '填满画框'}
                  </small>
                </div>
                <Icon icon={X} title="取消选中" onClick={back} />
              </div>
              {U.swap !== null ? (
                <div class="notice">
                  请在预览中选另一格。
                  <Btn
                    cls="word"
                    onClick={() => {
                      U.swap = null
                      draw()
                    }}
                  >
                    取消交换
                  </Btn>
                </div>
              ) : (
                <div class="frametools">
                  <Btn icon={Crop} onClick={() => pane('crop')}>
                    裁切
                  </Btn>
                  <Btn
                    icon={Repeat2}
                    disabled={f.locked || plan.frames.length < 2}
                    onClick={() => {
                      U.swap = index
                      draw()
                    }}
                  >
                    交换
                  </Btn>
                  <Btn icon={RefreshCw} disabled={f.locked} onClick={() => pane('replace')}>
                    换片
                  </Btn>
                  <Btn
                    icon={f.locked ? LockKeyhole : LockOpen}
                    active={f.locked}
                    onClick={() =>
                      mutate(() => {
                        f.locked = !f.locked
                      }, false)
                    }
                  >
                    {f.locked ? '解锁' : '锁定'}
                  </Btn>
                </div>
              )}
              <div class="stepgrid">
                <Btn
                  cls="word"
                  icon={ChevronLeft}
                  onClick={() => chooseFrame((index + plan.frames.length - 1) % plan.frames.length)}
                >
                  上一格
                </Btn>
                <Btn cls="word" onClick={() => chooseFrame((index + 1) % plan.frames.length)}>
                  下一格
                  <ChevronRight size={18} />
                </Btn>
              </div>
              {f.locked && <small>已防止换片与交换。改变画幅会尽量靠近当前格位。</small>}
            </div>
          ) : (
            <>
              <h3>画面设置</h3>
              <div class="setrows">
                <Btn icon={Grid2X2} onClick={() => pane('ratio')}>
                  画幅与尺寸<span>{shape === '7680∶4206' ? '参考横幅' : shape}</span>
                  <ChevronRight />
                </Btn>
                <Btn icon={Palette} onClick={() => pane('palette')}>
                  年份与配色
                  <span
                    class="ramp"
                    style={{ background: 'linear-gradient(90deg,' + plan.colors.join(',') + ')' }}
                  ></span>
                  <ChevronRight />
                </Btn>
                <Btn icon={Settings2} onClick={() => pane('sort')}>
                  照片顺序
                  <span>
                    {s.order === 'time'
                      ? '按日期'
                      : s.order === 'light'
                        ? '按明暗'
                        : s.reverse
                          ? '暖到冷'
                          : '冷到暖'}
                  </span>
                  <ChevronRight />
                </Btn>
                {list.length > 0 && (
                  <Btn icon={ScanEye} onClick={() => chooseFrame(plan.frames.indexOf(list[0]))}>
                    检查裁切<span>{list.length} 张</span>
                    <ChevronRight />
                  </Btn>
                )}
              </div>
              <p class="tiny-note desktop">
                {d.demo
                  ? '体验使用封面预览，制作高清作品请导入原片。'
                  : '原片不会被修改。导出时按当前布局重新读取原片。'}
              </p>
            </>
          )}
        </aside>
      </div>
      <div class="dock">
        <div class="dockinner">
          <Btn cls="bare" icon={Images} onClick={() => changeStage('gallery')}>
            返回选片
          </Btn>
          <div class="inline">
            <Btn cls="secondary" icon={Settings2} onClick={() => pane('ratio')}>
              {s.edge} px
            </Btn>
            <Btn cls="primary" icon={Download} onClick={output}>
              导出 JPEG
            </Btn>
          </div>
        </div>
      </div>
    </main>
  )
}
function Ratio() {
  const s = settings(),
    [size, setSize] = useState(s.ratio),
    [edge, setEdge] = useState(s.edge),
    [year, setYear] = useState(s.year)
  let [a, b] = size
  const ok =
    [+a, +b].every(n => Number.isInteger(n) && n >= 1 && n <= 99999) &&
    a / b >= 0.2 &&
    a / b <= 5 &&
    +edge >= 512 &&
    +edge <= 7680 &&
    Number.isInteger(+edge) &&
    /^\d{4}$/.test(year)
  const outputSize = ok ? dimensions({ edge: +edge, ratio: size }) : null
  function apply() {
    let next = { edge: Number(edge) }
    if (+a !== s.ratio[0] || +b !== s.ratio[1]) next.ratio = [+a, +b]
    if (year !== s.year) next.year = year
    style(next)
  }
  return (
    <div class="stack">
      <label class="row">
        作品年份
        <input
          class="num"
          inputMode="numeric"
          value={year}
          maxLength={4}
          onInput={e => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
        />
      </label>
      <div>
        <p class="lbl">画幅比例</p>
        <div class="ratioList">
          {[
            [7680, 4206, '参考横幅'],
            [16, 9],
            [3, 2],
            [1, 1],
            [4, 5],
            [9, 16],
          ].map(([x, y, t]) => (
            <Btn active={+a === x && +b === y} onClick={() => setSize([x, y])}>
              <span
                class="ratiobox"
                style={{ width: (22 * x) / Math.max(x, y), height: (22 * y) / Math.max(x, y) }}
              ></span>
              {t || x + '∶' + y}
            </Btn>
          ))}
        </div>
      </div>
      <label class="row">
        自定义宽高比
        <div class="inline">
          {[0, 1].map(i => (
            <>
              {i === 1 && <span>∶</span>}
              <input
                aria-label={i ? '比例高' : '比例宽'}
                class="num"
                inputMode="numeric"
                maxLength={5}
                value={size[i]}
                onInput={e => {
                  const copy = size.slice()
                  copy[i] = e.target.value.replace(/\D/g, '').slice(0, 5)
                  setSize(copy)
                }}
              />
            </>
          ))}
        </div>
      </label>
      <div>
        <label class="row">
          长边像素
          <input
            aria-label="长边像素"
            class="num"
            inputMode="numeric"
            maxLength={4}
            value={edge}
            onInput={e => setEdge(e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
        </label>
        <div class="chips">
          {[1280, 2048, 4096, 7680].map(v => (
            <Btn active={+edge === v} onClick={() => setEdge(v)}>
              {v}
            </Btn>
          ))}
        </div>
      </div>
      {ok ? (
        <p class="notice">
          {sized(...outputSize)}
          {' 像素　'}
          {edge > 4096 ? '超清输出，请保持前台运行。' : '更改比例后会重新分配格位。'}
        </p>
      ) : (
        <p class="notice warning">请填四位年份、1∶5 至 5∶1 的宽高比，长边 512 至 7680 像素。</p>
      )}
      <Btn cls="primary full" disabled={!ok} onClick={apply}>
        应用设置
      </Btn>
    </div>
  )
}
function ColorOptions() {
  const s = settings(),
    [palette, set] = useState(s.palette),
    [span, setW] = useState(s.span),
    [grain, setG] = useState(s.grain)
  return (
    <div class="stack">
      <div class="palettes">
        {Object.entries({
          auto: '从照片取色',
          reference: '参考渐变',
          forest: '山林',
          lake: '湖光',
          paper: '暖白',
        }).map(([k, name]) => (
          <Btn active={k === palette} onClick={() => set(k)}>
            {name}
            <i
              style={{
                background:
                  'linear-gradient(90deg,' + (fixed[k] || U.doc.plan.colors).join(',') + ')',
              }}
            />
            {palette === k ? <Check /> : <span />}
          </Btn>
        ))}
      </div>
      <label class="slide">
        年份宽度
        <input
          type="range"
          min={62}
          max={95}
          value={Math.round(span * 100)}
          onInput={e => setW(+e.target.value / 100)}
        />
        <b>{Math.round(span * 100)}%</b>
      </label>
      <label class="slide">
        纹理颗粒
        <input type="range" min={0} max={36} value={grain} onInput={e => setG(+e.target.value)} />
        <b>{grain}</b>
      </label>
      <small>只改变年份笔画。调整年份宽度时会重新匹配照片与格位。</small>
      <Btn
        cls="primary full"
        onClick={() => style({ palette, grain, ...(span !== s.span ? { span } : {}) })}
      >
        应用配色
      </Btn>
    </div>
  )
}
function Sorting() {
  const s = settings(),
    [order, set] = useState(s.order),
    [reverse, rev] = useState(s.reverse)
  return (
    <div class="stack">
      <div class="chips">
        {[
          ['spectrum', '色彩渐变'],
          ['light', '明暗过渡'],
          ['time', '拍摄日期'],
        ].map(([k, t]) => (
          <Btn active={k === order} onClick={() => set(k)}>
            {t}
          </Btn>
        ))}
      </div>
      <Switch
        label="反向排列"
        sub={
          order === 'spectrum'
            ? reverse
              ? '从暖色过渡到冷色'
              : '从冷色过渡到暖色'
            : order === 'light'
              ? reverse
                ? '从亮到暗'
                : '从暗到亮'
              : reverse
                ? '从晚到早'
                : '从早到晚'
        }
        value={reverse}
        onToggle={() => rev(!reverse)}
      />
      <p class="sub">按从左至右的整体趋势排列，同时考虑画幅与鸟类主体的位置。</p>
      <Btn cls="primary full" onClick={() => style({ order, reverse })}>
        重新排版
      </Btn>
    </div>
  )
}
function CropSheet() {
  const d = U.doc,
    f = d.plan.frames[U.frame],
    p = d.photos.find(v => v.id === f.id),
    ratio = d.plan.ratio
  const [crop, setCrop] = useState({ ...f.crop }),
    [fit, setFit] = useState(f.fit),
    [v, source] = useState(null)
  const c = useRef(),
    pts = useRef(new Map()),
    origin = useRef(null)
  const ar = (f.w * ratio) / f.h
  useEffect(() => {
    let view = null,
      aborted = false
    ;(async () => {
      const file = await photoFile(d, p)
      const data = file ? await decode(file) : await openImage(p.thumb)
      if (aborted) data.close()
      else {
        view = data
        source(data)
      }
    })().catch(problem)
    return () => {
      aborted = true
      view?.close()
    }
  }, [])
  useLayoutEffect(() => {
    if (!v || !c.current) return
    const canvas = c.current,
      w = canvas.width,
      h = canvas.height
    const ctx = canvas.getContext('2d', { alpha: false })
    ctx.imageSmoothingQuality = 'high'
    drawOne(ctx, v.img, { ...f, fit, crop }, p, ratio, 0, 0, w, h)
  }, [crop, fit, v])
  function values() {
    const list = Array.from(pts.current.values()),
      [a, b = a] = list
    if (!a) return
    return {
      x: (a[0] + b[0]) / 2,
      y: (a[1] + b[1]) / 2,
      dist: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
    }
  }
  function begin() {
    const b = values()
    if (!b) {
      origin.current = null
      return
    }
    const r = c.current.getBoundingClientRect(),
      v = cropFor({ ...f, crop }, p, ratio)
    origin.current = { b, r, v, zoom: crop.zoom }
  }
  function drag(e) {
    if (!pts.current.has(e.pointerId) || fit) return
    pts.current.set(e.pointerId, [e.clientX, e.clientY])
    const { b, r, v, zoom } = origin.current,
      now = values(),
      z = clamp((zoom * now.dist) / b.dist, 1, 5)
    const cx = v.x + ((b.x - r.left) / r.width) * v.w,
      cy = v.y + ((b.y - r.top) / r.height) * v.h
    const width = (v.w * zoom) / z,
      height = (v.h * zoom) / z
    setCrop({
      x: clamp(cx + (0.5 - (now.x - r.left) / r.width) * width, width / 2, 1 - width / 2),
      y: clamp(cy + (0.5 - (now.y - r.top) / r.height) * height, height / 2, 1 - height / 2),
      zoom: z,
    })
  }
  function release(e) {
    pts.current.delete(e.pointerId)
    begin()
  }
  return (
    <div class="stack">
      <div class="croptray">
        <canvas
          ref={c}
          class="cropview"
          width={Math.max(1, Math.round(1280 * Math.min(ar, 1)))}
          height={Math.max(1, Math.round(1280 * Math.min(1 / ar, 1)))}
          style={{ aspectRatio: String(ar) }}
          onPointerDown={e => {
            pts.current.set(e.pointerId, [e.clientX, e.clientY])
            e.currentTarget.setPointerCapture(e.pointerId)
            begin()
          }}
          onPointerMove={drag}
          onPointerUp={release}
          onPointerCancel={release}
        />
      </div>
      <div class="row">
        <small>{fit ? '保留整张照片，空余边缘柔化填充。' : '拖动画面移动主体，双指缩放。'}</small>
        <Btn
          cls="word"
          icon={RotateCcw}
          onClick={() => {
            setCrop(focus(p))
            setFit(false)
          }}
        >
          复位
        </Btn>
      </div>
      <label class="slide">
        缩放
        <input
          type="range"
          min="1"
          max="5"
          step=".02"
          value={crop.zoom}
          disabled={fit}
          onInput={e => setCrop({ ...crop, zoom: +e.target.value })}
        />
        <b>{crop.zoom.toFixed(1)}×</b>
      </label>
      <div class="chips">
        <Btn active={!fit} onClick={() => setFit(false)}>
          填满画框
        </Btn>
        <Btn active={fit} onClick={() => setFit(true)}>
          完整显示
        </Btn>
      </div>
      <Btn
        cls="primary full"
        onClick={() =>
          mutate(() => {
            Object.assign(f, { fit, crop, manual: true })
          })
        }
      >
        保存裁切
      </Btn>
    </div>
  )
}
function Replace() {
  const d = U.doc,
    f = d.plan.frames[U.frame],
    p = d.photos.find(t => t.id === f.id)
  const [q, search] = useState(''),
    [limit, more] = useState(60)
  const candidates = d.photos.filter(
    t =>
      !t.chosen &&
      !t.missing &&
      (t.name + t.date + t.labels.map(i => topics[i]).join('')).includes(q)
  )
  const weight = t =>
    (t.group === p.group ? -3 : 0) +
    Math.abs(t.axis - p.axis) +
    Math.abs(Math.log(t.ar / ((f.w * d.plan.ratio) / f.h))) * 0.47
  candidates.sort((a, b) => weight(a) - weight(b))
  return (
    <div class="stack">
      <p class="sub">同组照片优先，其余按颜色和画幅接近程度排列。选一张即可替换当前照片。</p>
      <input
        type="search"
        placeholder="文件名、题材、日期"
        aria-label="搜索备选照片"
        value={q}
        onInput={e => search(e.target.value)}
      />
      {!candidates.length && (
        <div class="notice">暂无可替换的照片。可以返回选片页添加照片，或在拼图中交换两张照片。</div>
      )}
      <div class="replacements">
        {candidates.slice(0, limit).map(t => (
          <button onClick={() => replaceFrame(t)}>
            <img src={t.src} alt={t.name} loading="lazy" />
            <span>{t.name}</span>
          </button>
        ))}
      </div>
      {candidates.length > limit && (
        <Btn cls="secondary" onClick={() => more(limit + 60)}>
          更多备选
        </Btn>
      )}
    </div>
  )
}
function MenuButton({ icon, label, note, click }) {
  return (
    <Btn cls="menuitem" icon={icon} onClick={click}>
      <span>
        {label}
        {note && <small>{note}</small>}
      </span>
      <ChevronRight size={16} />
    </Btn>
  )
}
function More() {
  const d = U.doc,
    n = d.photos.filter(p => p.stored).length
  return (
    <div class="menulist">
      <p class="notice">
        {d.demo
          ? '封面体验，未写入个人草稿'
          : d.temp
            ? '草稿保存受限，请另存工程'
            : `本机草稿 · ${d.photos.length} 张预览，${n} 份原片副本`}
      </p>
      {!d.demo && (
        <>
          <MenuButton
            icon={ImagePlus}
            label="添加照片"
            note="保留已有选择"
            click={() => getFile()}
          />
          <MenuButton
            icon={FolderPlus}
            label={appleTouch ? '从文件导入' : '从文件夹添加'}
            note={
              appleTouch
                ? '整批添加 HEIC、JPEG 等本机照片'
                : settings().folderJpeg !== false
                  ? '仅添加 JPEG，包含子文件夹'
                  : '添加所有支持的照片格式'
            }
            click={() => (appleTouch ? deviceGuide() : getFile('dir'))}
          />
          {missing().length > 0 && (
            <MenuButton icon={RefreshCw} label="补齐原片" click={() => getFile('link')} />
          )}
          <MenuButton
            icon={FolderPlus}
            label="关联原文件夹"
            note="按照片内容补齐原片和拍摄信息"
            click={() => (appleTouch ? deviceGuide(true) : getFile('linkdir'))}
          />
          <MenuButton
            icon={ScanEye}
            label="重新识别"
            note={'保留已有勾选和手工标签，当前为' + (d.settings.deep ? '观鸟加强' : '快速识别')}
            click={() =>
              ask(
                '重新识别照片？',
                '完成后只更新标签和评分。如需更新选片，请再用预选设置。',
                rescan,
                '开始识别'
              )
            }
          />
          <MenuButton
            icon={Info}
            label="导入记录"
            note={d.duplicates + ' 张重复，' + d.issues.length + ' 条异常记录'}
            click={() => pane('report')}
          />
        </>
      )}
      <MenuButton
        icon={Save}
        label="另存工程"
        note="保留预览、勾选和排版，不包含原片"
        click={pack}
      />
      <MenuButton
        icon={FileSpreadsheet}
        label="导出选片名录"
        note="CSV 可用于 Windows 一体版中的同一批 JPEG"
        click={csv}
      />
      <MenuButton
        icon={FileUp}
        label="载入选片名录"
        note="按文件内容匹配电脑版 CSV 或 JSON"
        click={() => getFile('csv')}
      />
      <MenuButton
        icon={Share2}
        label="分享应用"
        note="只分享网址和二维码"
        click={() => pane('shareApp')}
      />
      <MenuButton icon={CircleHelp} label="使用帮助与离线设置" click={() => pane('help')} />
      <MenuButton icon={FolderOpen} label="返回首页" click={() => home()} />
    </div>
  )
}
function History() {
  return (
    <div class="stack">
      {U.temp && <p class="notice warning">本机存储不可用。请使用正常浏览模式，或手动另存工程。</p>}
      {U.list.length ? (
        U.list.map(d => (
          <div class="draft" key={d.id}>
            <button onClick={() => openDoc(d.id)}>
              <b>
                {d.year} · 已选 {d.chosen} / {d.count} 张
              </b>
              <small>
                {new Date(d.updated).toLocaleString('zh-CN', { hour12: false })}
                {'　'}
                {d.stored} 份原片
              </small>
            </button>
            <Icon icon={Trash2} title="删除草稿" onClick={() => removeDoc(d)} />
          </div>
        ))
      ) : (
        <p>还没有本机草稿。导入个人照片后会自动保存。</p>
      )}
      <small>
        草稿只在当前设备和浏览器中可见。清除浏览器数据或系统回收空间可能使草稿丢失，请另存重要工程。
      </small>
      <Btn cls="secondary full" icon={FileUp} onClick={() => getFile('file')}>
        载入工程文件
      </Btn>
    </div>
  )
}
function Report() {
  const d = U.doc,
    r = U.report
  const days = new Set(d.photos.map(p => p.date).filter(Boolean))
  const editors = d.photos.filter(p => p.editor).length,
    lr = d.photos.filter(p => p.editor?.includes('LR')).length,
    ps = d.photos.filter(p => p.editor?.includes('PS')).length
  return (
    <div class="stack">
      {r && (
        <div>
          <h3>{r.paused ? '已停止，当前进度已保留' : '本次导入'}</h3>
          <p>
            新增 {r.added} 张，关联 {r.linked} 张，重复 {r.dupe} 张，未匹配 {r.extra} 张，格式跳过 {r.skipped} 张，读取失败 {r.failed} 张。
            {r.updated > 0 ? '补读了 ' + r.updated + ' 张照片的拍摄信息。' : ''}
          </p>
        </div>
      )}
      {r?.done > 0 && (
        <div class="notice">
          <span>
            处理 {countLabel(r.done)} / {countLabel(r.total)} 张
            {!r.link && ' · 新匹配 ' + countLabel(r.matched) + ' 张'} · 用时 {timeLabel(r.duration)}
          </span>
          {r.ignoredDirs > 0 && <span>跳过 {r.ignoredDirs} 个软件或缓存目录</span>}
        </div>
      )}
      {r?.quick && (
        <div class="notice">
          自动分成 {r.batches} 批。新增照片中，{r.embedded} 张使用内嵌小图，{r.scaled} 张在本机缩小。网页无法查看 iCloud 的下载量。
        </div>
      )}
      {r?.warning && <div class="notice warning">{r.warning}</div>}
      {appleTouch && r?.failed > 0 && (
        <div class="notice warning">
          <span>可重新导入这一批，已成功的相同文件会自动跳过。</span>
          <Btn cls="word" onClick={() => deviceGuide(!!r.link)}>
            从文件重试
          </Btn>
        </div>
      )}
      <p class="sub">
        项目现有 {d.photos.length} 张，累计去重 {d.duplicates} 张。
        {!picked().length
          ? '目前没有选中的照片。可在「全部」中手动挑选，或调整年份和题材。'
          : '原文件未改动。'}
      </p>
      {!d.demo && (
        <div>
          <h3>拍摄与修图记录</h3>
          <p>
            共 {days.size} 个拍摄日，{d.photos.filter(p => p.time).length} 张有具体时刻，
            {d.photos.filter(p => !p.date).length} 张未标日期，
            {d.photos.filter(p => crossYear(p, d.settings)).length} 张跨年。
          </p>
          <p>
            识别到 {editors} 张有修图记录，LR {lr} 张，PS {ps} 张
            {lr + ps > editors ? '，两者均有 ' + (lr + ps - editors) + ' 张' : ''}。
            {d.settings.preferEdited !== false ? '预选优先考虑这些照片。' : '当前未开启修图优先。'}
          </p>
          <p class="sub">按文件中保留的软件和编辑历史判断。记录被清除的照片可能无法识别。</p>
        </div>
      )}
      {!!d.issues.length && (
        <div>
          <b>最近的异常记录</b>
          {d.issues.map(e => (
            <p class="sub issue">{e}</p>
          ))}
        </div>
      )}
      <Btn cls="primary" onClick={closeSheet}>
        返回作品
      </Btn>
    </div>
  )
}
// Deliberately share only the canonical application URL. No project IDs, photos, or tracking parameters.
const applicationURL = 'https://year-in-frames-n7vh2.epic-sun-9149.chatgpt.site'
function ShareApp() {
  const [notice, setNotice] = useState('')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(applicationURL)
      setNotice('链接已复制，可以发给朋友了。')
    } catch {
      const el = $$('site-url')
      el.focus()
      el.select()
      el.setSelectionRange(0, applicationURL.length)
      let ok = false
      try {
        ok = document.execCommand('copy')
      } catch {}
      setNotice(ok ? '链接已复制，可以发给朋友了。' : '网址已选中。可长按复制，或按 Ctrl+C。')
    }
  }
  const send = async () => {
    try {
      await navigator.share({ title: '年度影像 · 选片与拼图', url: applicationURL })
    } catch (e) {
      if (e.name !== 'AbortError') setNotice('当前浏览器未能分享，请复制链接。')
    }
  }
  return (
    <div class="stack appshare">
      <div>
        <h3>扫码打开年度影像</h3>
        <p>手机浏览器打开即可使用，无需登录。</p>
      </div>
      <img
        src={url('share-qr.png', 'image/png')}
        width="205"
        height="205"
        alt="年度影像公开网址二维码"
      />
      <input
        id="site-url"
        type="url"
        aria-label="公开网址"
        readOnly
        value={applicationURL}
        onClick={e => e.currentTarget.select()}
      />
      <div class="inline">
        <Btn cls="primary flex" onClick={copy}>
          复制链接
        </Btn>
        {!desktopHost && typeof navigator.share === 'function' && (
          <Btn icon={Share2} cls="secondary flex" onClick={send}>
            分享网址
          </Btn>
        )}
      </div>
      {notice && <b role="status">{notice}</b>}
      <small>只分享应用网址。朋友看得到首页的年度鸟图，看不到你导入的照片、勾选或草稿。</small>
    </div>
  )
}
function Help() {
  return (
    <div class="stack help">
      <div>
        <h3>相册多选与预览筛片 · 1.3</h3>
        <p>
          iPhone 上直接多选照片，点一次「完成」，无需另存。系统可能先从 iCloud
          下载整批，网页无法控制这一步或显示下载进度。收到文件后，每 {batchSize} 张自动保存一次进度，全部完成后统一预选。
        </p>
        <p>
          默认优先读取合适的内嵌预览。没有合适小图时由浏览器逐张解码、缩小。选片和排版用预览，查看器中点图放大可读原片。导出时只用入选照片的原片。
        </p>
        <p>
          保持本页在前台。大文件在出图前只保存预览和选片记录。关闭或刷新后可能要重新关联原片。可在「调配额」关闭「相册预览优先」，导入时尽量缓存原片，单份草稿最多
          512 MB。
        </p>
        <p>
          如果一直在「等待相册交回照片」，请检查「照片」里能否打开 iCloud
          原图。若无法打开，可换个网络，或暂时关闭影响 iCloud 连接的 VPN 或代理，再重试。
        </p>
        <p>若另有照片，点「添加」再多选，最后点「合并预选」。手动选择和排除会保留。</p>
      </div>
      <div>
        <h3>拍摄时间与修图记录 · 1.2</h3>
        <p>
          按照片里的本地拍摄时间排序。缺少记录时参考日期文件夹、文件名，无法确定的放在「未标日期」。可点月份、选具体日期，或按间隔
          90 分钟的拍摄场次浏览。点日期标题收起或展开一组。
        </p>
        <p>
          预选默认优先挑出有 Lightroom、Photoshop
          软件或编辑历史记录的候选，仍按年份、题材和相似连拍筛选。手动勾选或排除优先。可在预选设置中关闭，点搜索图标筛选修图记录。导出时不一定保留记录，所以没有标记的照片也可能修过。
        </p>
        <p>
          旧草稿会读取本机已有原片。如需补充，点「关联原文件夹」重新指定原目录，选片和排版会保留。
        </p>
      </div>
      <div>
        <h3>大文件夹导入</h3>
        <p>
          点「选择文件夹」后，浏览器可能先统计全部文件。等待清单时还没有开始识别。如果 Brave
          一直没有返回文件，可将整个文件夹直接拖入网页。照片会依次在本机分析，题材匹配数量与最终预选数量可能不同。
        </p>
      </div>
      <div class="notice">
        <ShieldCheck size={20} />
        <span>导入的照片、勾选和草稿只留在本机。封面体验使用 2026 年度鸟图的缩小预览。</span>
      </div>
      <div>
        <h3>从哪里开始</h3>
        <p>
          选年份、题材和目标张数，再从相册多选照片。可分批追加。桌面浏览器也可选择整个目录，默认只读取
          JPEG
          并跳过旧版年度鸟图的输出目录。在「调配额」中可更改格式限制。只在云相册里的照片，需要系统先下载。
        </p>
      </div>
      <div>
        <h3>预选和复核</h3>
        <p>
          每张照片可以有多个标签，拼图只使用一次。日期优先读相机信息，再看文件名。远鸟、逆光、人文场景容易误判，请看「待确认」和「全部」。点开照片可修改标签，左右滑动换片。
        </p>
      </div>
      <div>
        <h3>编辑和保存</h3>
        <p>
          可以直接出图，也可以预览后交换格位、拖动裁切、双指缩放。超大图按块编码，低内存设备建议先试
          2048 像素。分享或下载后，原片仍保持原样。
        </p>
      </div>
      <div>
        <h3>本机进度</h3>
        <p>
          自动保存缩略图和部分原片副本，每个草稿最多保留 512 MB
          原片。浏览器缓存可能清除，重要选择请另存工程并保留原片。重开时如缺少原片，可选中同一批文件自动关联。请勿同时在多个标签页编辑同一草稿。
        </p>
      </div>
      {!embedded && !desktopHost && (
        <div>
          <h3>添加到手机主屏幕</h3>
          <p>
            iPhone 用 Safari 分享菜单中的「添加到主屏幕」，安卓用 Chrome
            的安装选项。请在常用入口中提前准备离线资源，完成后再断网。切后台可能暂停。恢复时重新添加同一批照片会自动去重。
          </p>
        </div>
      )}
      {U.cache === 'unsupported' ? (
        <p class="notice">当前环境不支持离线安装。请使用独立离线文件，或从 HTTPS 地址打开。</p>
      ) : (
        <Btn cls="secondary" icon={U.cache === 'ready' ? CircleCheck : WifiOff} onClick={offline}>
          {U.cache === 'ready' ? '离线资源已就绪' : '准备离线资源 · 约 48 MB'}
        </Btn>
      )}
      <a
        class="credits"
        href={url('credits.html', 'text/html')}
        target="_blank"
        rel="noopener noreferrer"
      >
        封面说明与开源许可
      </a>
    </div>
  )
}
function Output() {
  const out = U.download,
    isPhoto = out.kind === 'photo',
    can = !!shareFile()
  return (
    <div class="stack">
      {isPhoto && (
        <div class="resultpic">
          <img src={U.preview || out.href} alt="成品小样" />
        </div>
      )}
      <div>
        <b class="wrapany">{out.name}</b>
        <p class="sub">
          {fmt(out.blob.size)}
          {isPhoto
            ? ' · ' + picked().length + ' 张照片，已完成合成'
            : out.kind === 'project'
              ? ' · 工程含缩略图，跨设备请另备原片'
              : ' · 已选照片名录，不含原图'}
        </p>
      </div>
      {can && (
        <Btn icon={Share2} cls="primary full" onClick={share}>
          {isPhoto ? '分享或存入相册' : '分享文件'}
        </Btn>
      )}
      <a
        class={'btn full ' + (can ? 'secondary' : 'primary')}
        href={out.href}
        download={out.name}
        target={desktopHost ? '_self' : '_blank'}
        rel="noopener"
      >
        <Download size={19} />
        {isPhoto ? '下载 JPEG' : '保存文件'}
      </a>
      {isPhoto && (
        <p class="sub">
          上方为小样，请用下载按钮保存完整分辨率。
          {!desktopHost && '在 iPhone 上，也可在系统分享菜单选择「存储图像」。'}
        </p>
      )}
    </div>
  )
}
const sheets = {
  device: ['从文件导入', DeviceGuide],
  shareApp: ['分享应用', ShareApp],
  tune: ['预选设置', Tune],
  more: ['作品管理', More],
  history: ['本机草稿', History],
  help: ['使用帮助', Help],
  report: ['导入记录', Report],
  ratio: ['画幅与尺寸', Ratio],
  palette: ['年份与配色', ColorOptions],
  sort: ['照片顺序', Sorting],
  crop: ['调整裁切', CropSheet],
  replace: ['换一张照片', Replace],
  out: ['文件已生成', Output],
}
function taskCaption(b) {
  if (b.halt) return b.phase === 'photos' ? '正在保留进度' : '正在停止'
  if (b.pause) return '已暂停筛片'
  if (b.apple && b.phase === 'wait')
    return b.unavailable ? '还没收到文件' : b.device ? '等待本机文件' : '等待相册交回照片'
  if (b.unavailable && b.phase === 'wait') return '未收到文件'
  return b.text
}
const countLabel = n => Number(n || 0).toLocaleString('zh-CN')
function ImportPanel({ b }) {
  const now = Date.now(),
    age = elapsed(b, now),
    etaText = eta(b, now)
  const choice = b.phase === 'wait',
    scan = b.phase === 'scan',
    loading = b.phase === 'model',
    photos = b.phase === 'photos',
    finish = b.phase === 'finish'
  const linking = b.linking,
    folder = b.isDir,
    timeout = now - b.changed > 15000 && !b.pause && !b.halt
  const tally = photos || finish
  const detailScan = scan && !!b.listSize
  const waitingTooLong = choice && (age >= 8000 || b.unavailable)
  const retry = (mode, device = b.device) => {
    stopImport(b, true)
    getFile(mode, device)
  }
  const openDevice = () => {
    stopImport(b, true)
    deviceGuide(!!linking)
  }
  const slowFile = photos && b.skipRead && now - b.readSince > 6000 && !b.pause && !b.halt
  const steps = linking
    ? ['读取文件', '核对原片', '保存']
    : ['读取文件', '准备识别', '本机筛片', '预选']
  if (b.mode === 'rescan') steps[3] = '保存'
  if (b.apple && choice) steps[0] = b.device ? '选择文件' : '相册准备'
  const phaseIndex = tally ? (finish ? steps.length - 1 : steps.length - 2) : loading ? 1 : 0
  const meter = detailScan || photos || (loading && b.modelBytes > 0 && b.progress < 0.999)
  const total = countLabel(b.total)
  return (
    <div
      class={
        'stack ingest phase-' +
        b.phase +
        (b.pause ? ' is-paused' : '') +
        (b.unavailable && choice ? ' emptyReturn' : '')
      }
      data-stage={b.phase}
    >
      <div class="ingestSteps">
        {steps.map((label, i) => (
          <div
            key={label}
            class={i < phaseIndex ? 'past' : i === phaseIndex ? 'here' : ''}
            aria-current={i === phaseIndex ? 'step' : null}
          >
            <i />
            {label}
          </div>
        ))}
      </div>
      <div class="taskTop">
        <span>{b.topics === topics.join(' · ') ? '全部 5 个题材' : b.topics}</span>
        <span role="timer">
          {b.pause ? '已用' : choice ? '已等' : '已用'} {timeLabel(age)}
        </span>
      </div>
      {choice && (
        <div class="waitIntro" role="status">
          {b.apple ? (
            <>
              <b>
                {b.unavailable
                  ? '本批收到 0 个文件'
                  : b.device
                    ? '请在「文件」里选择本机照片'
                    : '网页还没收到照片'}
              </b>
              <p>
                {b.unavailable
                  ? b.emptyReturn
                    ? '可能取消了选择，或系统没能准备好整批照片。文件稍后到达仍会自动接收。'
                    : '系统未能打开选择窗口，可以换一种方式重试。'
                  : b.device
                    ? '如有菜单，选「选取文件」。选好后网页会自动读取，支持 HEIC 和 JPEG。'
                    : '在相册点一次「完成」。系统可能正在从 iCloud 下载原片，网页看不到下载进度。收到照片后会自动筛片。'}
              </p>
              {U.doc?.photos.length > 0 && (
                <small>作品中已有 {U.doc.photos.length} 张，取消等待会保留它们。</small>
              )}
            </>
          ) : (
            <>
              <b>
                {b.unavailable
                  ? '浏览器没有交回文件'
                  : folder
                    ? '等待浏览器返回文件清单'
                    : '等待系统返回照片'}
              </b>
              <p>
                {folder
                  ? '选定文件夹后，浏览器可能先统计所有文件，包括底片。如果出现文件数量确认框，请核对后确认。'
                  : '确认选择后，系统可能还在准备照片或从 iCloud 下载原图。'}
                收到清单后会自动开始。
              </p>
            </>
          )}
        </div>
      )}
      {scan && (
        <div class="readCount">
          <b>
            {countLabel(b.scanned)}
            {b.listSize ? ' / ' + countLabel(b.listSize) : ''}
          </b>
          <span>
            {b.apple && b.received
              ? '本批收到 ' + countLabel(b.received) + ' 个文件'
              : '已检查文件'}
          </span>
        </div>
      )}
      {loading && (
        <div class="modelStatus">
          <b>{b.detail}</b>
          {!!b.modelBytes && (
            <span>
              {(b.modelBytes / 1e6).toFixed(1)} / {(b.modelTotal / 1e6).toFixed(1)} MB
            </span>
          )}
        </div>
      )}
      {tally && (
        <div class="readCount">
          <b>
            {countLabel(b.done)} <em>/ {total} 张</em>
          </b>
          <strong>
            {b.done > 0 && b.done * 100 < b.total
              ? '<1'
              : Math.floor((100 * b.done) / Math.max(1, b.total))}
            %
          </strong>
        </div>
      )}
      {!b.unavailable && !(b.apple && choice) && (
        <progress
          aria-label={taskCaption(b)}
          max="1"
          {...(meter ? { value: b.progress } : finish ? { value: 1 } : {})}
        />
      )}
      {scan && (
        <div class="taskPair">
          <span>
            {b.scannedDirs
              ? '已读 ' + countLabel(b.scannedDirs) + ' 个目录'
              : '已跳过 ' + countLabel(b.skipped) + ' 个文件'}
          </span>
          <b>
            找到 {countLabel(b.found)} 张{b.jpegOnly ? ' JPEG' : ''}
          </b>
        </div>
      )}
      {b.quick && tally && (
        <div class="batchMeter">
          <b>{finish ? '统一预选' : '自动处理第 ' + b.batch + ' / ' + b.batches + ' 批'}</b>
          <span>
            {b.total > batchSize ? '每批最多 ' + batchSize + ' 张' : '共 ' + b.total + ' 张'}
          </span>
        </div>
      )}
      {loading && (
        <div class="taskPair">
          <span>
            {b.apple ? '已收到' : '准备处理'} {total} 张
          </span>
          <span>
            {b.skipped ? '已跳过 ' + countLabel(b.skipped) + ' 个文件' : '识别在本机进行'}
          </span>
        </div>
      )}
      {tally && (
        <>
          <div class="taskPair">
            <span>
              {finish
                ? '正在整理结果'
                : b.pause
                  ? '已暂停，可随时继续'
                  : b.halt
                    ? '正在保存已完成的照片'
                    : b.operation || '正在开始'}
            </span>
            <b>{etaText}</b>
          </div>
          <div class="tallies">
            <div>
              <b>{countLabel(linking ? b.linked : b.matched)}</b>
              <small>{linking ? '补齐原片' : '题材匹配'}</small>
            </div>
            <div>
              <b>{countLabel(linking ? b.extra : b.dupe)}</b>
              <small>{linking ? '无需关联' : '跳过重复'}</small>
            </div>
            <div>
              <b>{countLabel(b.failed)}</b>
              <small>读取失败</small>
            </div>
          </div>
          {(b.thumb || b.filename) && (
            <div class="taskPhoto">
              {b.thumb ? <img width="52" height="52" src={b.thumb} alt="" /> : <Camera size={28} />}
              <div>
                <b>{b.thumb ? '最近处理 · ' + b.labels : '开始读取'}</b>
                <span dir="auto">{b.lastName || b.filename}</span>
              </div>
            </div>
          )}
          {b.storageWarning ? (
            <small class="issue">存储空间不足，当前进度可能无法自动保存。完成后请另存工程。</small>
          ) : (
            <div class="taskSave">
              {b.saved > 0 ? '已保存到第 ' + countLabel(b.saved) + ' 张' : '正在处理第一批照片'}
              {b.skipped > 0 ? ' · 已过滤 ' + countLabel(b.skipped) + ' 个文件' : ''}
            </div>
          )}
        </>
      )}
      {b.warning && <div class="notice warning">{b.warning}</div>}
      {waitingTooLong && (
        <div class="notice waitNote">
          {b.apple
            ? b.device
              ? '选不到文件夹时，可改用「多选文件」，选择已经存到本机的照片。'
              : age >= 30000
                ? '若相册中的原图也打不开，请检查 iCloud 连接。使用 VPN 或代理时，可尝试暂时关闭或切换网络。原图能打开的话，继续等待即可。'
                : '请保持联网，不用重复点「完成」。照片较多时，系统准备可能需要几分钟。'
            : folder
              ? '若早已确认却一直停在这里，请从资源管理器直接拖入文件夹，或改选一个日期目录。'
              : '网页还没有收到照片，筛片尚未开始。若长时间没有进展，可先选少量照片，之后点「添加」继续。'}
        </div>
      )}
      {slowFile && (
        <div class="notice waitNote">
          <span>
            读取第 {b.done + 1} 张已用 {timeLabel(now - b.readSince)}
            {b.readBytes > 0 ? ' · ' + fmt(b.readBytes) + ' / ' + fmt(b.readSize) : ''}
          </span>
          <Btn cls="word" onClick={() => b.skipRead?.()}>
            跳过这张
          </Btn>
        </div>
      )}
      {timeout && !choice && !finish && !slowFile && (
        <div class="notice waitNote">
          {loading
            ? '模型读取较慢，请检查连接。超时后仍可手动选片。'
            : scan
              ? '当前目录暂时没有返回新文件，可以停止后改选较小的子目录。'
              : '当前照片用时较长，可稍候或停止并保留已处理的部分。'}
          {photos && b.filename && <span class="wrapany">{b.filename}</span>}
        </div>
      )}
      {choice && folder && !b.apple && (
        <div class="dropInvite">
          <FolderPlus size={19} />
          <span>也可以直接拖入整个文件夹</span>
        </div>
      )}
      {choice && b.apple && (
        <div class="appleOptions">
          {(waitingTooLong || b.device) && (
            <Btn
              icon={FolderOpen}
              cls={b.device ? 'primary' : 'word'}
              onClick={b.device ? () => retry(linking ? 'link' : 'normal', true) : openDevice}
            >
              {b.device ? '多选文件' : '从文件导入'}
            </Btn>
          )}
          <div class="actions pickerActions">
            <Btn cls="secondary flex" onClick={() => stopImport(b)}>
              取消等待
            </Btn>
            <Btn cls="secondary flex" onClick={() => retry(linking ? 'link' : 'normal', false)}>
              {b.device ? '改选相册' : '重新选择'}
            </Btn>
          </div>
        </div>
      )}
      {choice && !b.apple && (
        <div class="actions pickerActions">
          <Btn cls="secondary flex" onClick={() => stopImport(b)}>
            取消等待
          </Btn>
          {folder && (
            <Btn cls="secondary flex" onClick={() => retry(linking ? 'link' : 'normal')}>
              改选照片
            </Btn>
          )}
          <Btn cls="primary flex" onClick={() => retry(b.mode)}>
            重新选择
          </Btn>
        </div>
      )}
      {!choice && !finish && (
        <div class="actions">
          {photos && (
            <Btn
              icon={b.pause ? Play : Pause}
              disabled={b.halt}
              cls="primary flex"
              onClick={() => pauseJob(b)}
            >
              {b.pause ? '继续' : '暂停'}
            </Btn>
          )}
          <Btn cls="secondary flex" disabled={b.halt} onClick={() => stopImport(b)}>
            {b.halt ? '正在停止…' : photos ? '停止并保留' : '取消导入'}
          </Btn>
        </div>
      )}
      <small class="localTip">
        <ShieldCheck size={16} />
        {choice ? '只在本机读取，不会上传照片。' : '本机处理，请保持网页在前台。'}
      </small>
    </div>
  )
}
function Modal() {
  const ref = useRef()
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const prev = document.activeElement,
      old = document.body.style.overflow
    el.focus({ preventScroll: true })
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = old
      prev?.focus?.({ preventScroll: true })
    }
  }, [U.sheet, !!U.prompt, !!U.busy, !!U.error])
  const b = U.busy
  const [, rerender] = useState(0)
  useEffect(() => {
    if (!b?.ingest) return
    const oldTitle = document.title
    const tick = () => {
      if (U.busy !== b) return
      const percent = b.phase === 'photos' && !b.pause ? Math.floor(b.progress * 100) + '% · ' : ''
      const label = percent + taskCaption(b) + ' · 年度影像'
      if (document.title !== label) document.title = label
      rerender(n => n + 1)
    }
    b.tick = tick
    tick()
    const timer = setInterval(tick, 500)
    return () => {
      clearInterval(timer)
      b.tick = null
      document.title = oldTitle
    }
  }, [b])
  let content, title, close
  if (b?.ingest) {
    title = taskCaption(b)
    content = <ImportPanel b={b} />
  } else if (b) {
    title = b.text
    content = (
      <div class="stack">
        <progress max="1" {...(b.progress ? { value: b.progress } : {})} />
        <p class="sub wrapany">{b.detail}</p>
        {b.canStop && (
          <div class="actions">
            {b.canPause && (
              <Btn
                icon={b.pause ? Play : Pause}
                cls="secondary flex"
                onClick={() => {
                  b.pause = !b.pause
                  draw()
                }}
              >
                {b.pause ? '继续' : '暂停'}
              </Btn>
            )}
            <Btn
              cls="secondary"
              disabled={b.halt}
              onClick={() => {
                b.halt = true
                b.pause = false
                b.controller?.abort()
                draw()
              }}
            >
              {b.halt ? '正在停止…' : b.canPause ? '停止并保留' : '取消导出'}
            </Btn>
          </div>
        )}
        <small>请保持网页在前台，完成后再切换应用。</small>
      </div>
    )
  } else if (U.error) {
    const retryMode = U.retryDevice
    title = '操作提示'
    close = () => {
      U.retryDevice = ''
      U.error = ''
      draw()
    }
    content = (
      <div class="stack">
        <p class="wrapany">{U.error}</p>
        {retryMode && (
          <Btn
            cls="primary"
            onClick={() => {
              U.retryDevice = ''
              deviceGuide(retryMode === 'link')
            }}
          >
            从文件导入
          </Btn>
        )}
        <Btn cls={retryMode ? 'secondary' : 'primary'} onClick={close}>
          知道了
        </Btn>
      </div>
    )
  } else if (U.prompt) {
    const q = U.prompt
    title = q.title
    close = () => {
      U.prompt = null
      draw()
    }
    content = (
      <div class="stack">
        <p>{q.message}</p>
        <div class="actions">
          <Btn cls="secondary" onClick={close}>
            取消
          </Btn>
          <Btn
            cls={'flex ' + (q.danger ? 'danger' : 'primary')}
            onClick={() => {
              close()
              act(q.action)
            }}
          >
            {q.button}
          </Btn>
        </div>
      </div>
    )
  } else if (U.sheet === 'cover') {
    return (
      <div
        class="backdrop coverDlg"
        tabIndex={-1}
        role="dialog"
        aria-label="2026 年度鸟图大图"
        aria-modal="true"
        ref={ref}
        onClick={e => {
          if (e.target === e.currentTarget) closeSheet()
        }}
      >
        <div class="coverView">
          <div>
            <b>2026 年度鸟图</b>
            <Icon title="关闭大图" icon={X} onClick={closeSheet} />
          </div>
          <img
            src={url('showcase.jpg', 'image/jpeg')}
            width="1400"
            height="1400"
            alt="2026 年度鸟图完整预览"
          />
          <div>
            <span>166 张 · 封面预览</span>
            <Btn
              cls="secondary"
              icon={Play}
              onClick={() => {
                closeSheet()
                openDoc(null, 'demo')
              }}
            >
              体验排版
            </Btn>
          </div>
        </div>
      </div>
    )
  } else if (U.sheet === 'photo') {
    return (
      <div
        class="backdrop photoDlg"
        tabIndex={-1}
        role="dialog"
        aria-label="照片详情"
        aria-modal="true"
        ref={ref}
      >
        <Viewer key={U.current.id} />
      </div>
    )
  } else if (sheets[U.sheet]) {
    let View
    ;[title, View] = sheets[U.sheet]
    content = <View />
    close = closeSheet
  } else return null
  function trap(e) {
    if (e.key !== 'Tab') return
    const buttons = Array.from(
      ref.current.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select')
    )
    if (!buttons.length) {
      e.preventDefault()
      return
    }
    let a = buttons[0],
      z = buttons[buttons.length - 1]
    if (e.shiftKey && (document.activeElement === a || document.activeElement === ref.current)) {
      e.preventDefault()
      z.focus()
    }
    if (!e.shiftKey && document.activeElement === z) {
      e.preventDefault()
      a.focus()
    }
  }
  return (
    <div
      class="backdrop"
      onMouseDown={e => {
        if (e.target === e.currentTarget && close) close()
      }}
      tabIndex={-1}
      onKeyDown={trap}
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <section class={'sheet' + (b?.ingest ? ' taskSheet' : '')} key={b?.ingest ? 'ingest' : title}>
        <div class="sheethead">
          <h2 aria-live={b?.ingest ? 'polite' : undefined}>{title}</h2>
          {close && <Icon icon={X} title="关闭" onClick={close} />}
        </div>
        <div class="sheetbody">{content}</div>
      </section>
    </div>
  )
}
function App() {
  const d = U.doc
  const change = e => {
    const files = e.target.files
    if (!files?.length && ['project', 'roster'].includes(e.target.id)) return
    if (e.target.id === 'project') act(() => openDoc(files[0], 'file'))
    else if (e.target.id === 'roster') act(() => readCSV(files[0]))
    else act(() => acceptFiles(e.target))
  }
  return (
    <>
      <Header />
      {!d || (U.busy?.ingest && U.busy.created) ? (
        <Start />
      ) : d.stage === 'layout' && d.plan ? (
        <Layout />
      ) : (
        <Gallery />
      )}
      <Modal />
      {U.toast && !U.busy && !U.sheet && !U.prompt && !U.error && (
        <div class="toast" role="status">
          {U.toast}
        </div>
      )}
      <input
        key={'input-' + (U.inputKey || 0)}
        id="input"
        onInput={change}
        type="file"
        multiple
        accept={appleTouch ? 'image/*' : 'image/*,.heic,.heif,.jpg,.jpeg,.png,.webp,.avif'}
        hidden
        onChange={change}
      />
      <input
        key={'dir-' + (U.inputKey || 0)}
        id="directory"
        onInput={change}
        type="file"
        multiple
        webkitdirectory={true}
        directory=""
        hidden
        onChange={change}
      />
      {appleTouch && (
        <input
          key={'device-' + (U.inputKey || 0)}
          id="deviceFiles"
          onInput={change}
          type="file"
          multiple
          hidden
          onChange={change}
        />
      )}
      <input id="project" type="file" hidden accept=".json,application/json" onChange={change} />
      <input
        id="roster"
        type="file"
        hidden
        accept=".csv,.json,text/csv,application/json"
        onChange={change}
      />
    </>
  )
}
const root = $$('root')
const canDrop = () =>
  !U.doc?.demo &&
  (!U.busy || U.busy.phase === 'wait') &&
  (!U.sheet || U.sheet === 'more') &&
  !U.prompt &&
  !U.error
const fileDrag = e => Array.from(e.dataTransfer?.types || []).includes('Files')
let resetDrag
function clearDrag() {
  clearTimeout(resetDrag)
  document.body.classList.remove('fileHover')
}
addEventListener('dragover', e => {
  if (!fileDrag(e)) return
  e.preventDefault()
  if (!canDrop()) {
    e.dataTransfer.dropEffect = 'none'
    return
  }
  e.dataTransfer.dropEffect = 'copy'
  document.body.classList.add('fileHover')
  clearTimeout(resetDrag)
  resetDrag = setTimeout(clearDrag, 700)
})
addEventListener('dragleave', e => {
  if (!e.relatedTarget) clearDrag()
})
addEventListener('drop', e => {
  clearDrag()
  if (!fileDrag(e) && !e.dataTransfer?.files?.length) return
  e.preventDefault()
  if (!canDrop() || (!U.doc && !valid(U.settings))) return
  act(() => acceptDrop(e.dataTransfer))
})
root.replaceChildren()
function paint() {
  render(<App revision={++U.build} />, root)
}
listen(paint)
addEventListener('keydown', e => {
  if (e.key === 'Escape' && U.busy?.phase === 'wait') {
    stopImport(U.busy)
    return
  }
  if (e.key === 'Escape' && !U.busy) {
    if (U.error) {
      U.error = ''
      U.retryDevice = ''
      draw()
    } else if (U.prompt) {
      U.prompt = null
      draw()
    } else if (U.sheet) closeSheet()
    else if (U.frame !== -1) {
      U.frame = -1
      U.swap = null
      draw()
    }
  }
  if (
    U.doc?.stage === 'layout' &&
    e.key.toLowerCase() === 'z' &&
    (e.ctrlKey || e.metaKey) &&
    !U.sheet &&
    !U.busy
  ) {
    e.preventDefault()
    undo(e.shiftKey)
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flush()
  else act(pollPicker)
})
addEventListener('pageshow', () => act(pollPicker))
addEventListener('focus', () => act(pollPicker))
addEventListener('pagehide', () => flush())
restoreJob()
paint()
drafts()
setupOffline()
