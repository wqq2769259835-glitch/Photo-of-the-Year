const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto')
const root = 'dist/',
  read = p => fs.readFileSync(p, 'utf8')
const escape = s =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const legal = [
  [
    'TinyCLIP · Microsoft',
    'https://github.com/microsoft/Cream/tree/main/TinyCLIP',
    'third_party/MIT-TinyCLIP.txt',
  ],
  [
    'OpenCV Zoo · YOLOX-S',
    'https://github.com/opencv/opencv_zoo/tree/main/models/object_detection_yolox',
    'third_party/YOLOX-LICENSE.txt',
  ],
  [
    'ONNX Runtime Web 1.22.0',
    'https://github.com/microsoft/onnxruntime/tree/v1.22.0',
    'third_party/MIT-ORT.txt',
  ],
  [
    'ONNX Runtime 第三方声明',
    'https://github.com/microsoft/onnxruntime/blob/v1.22.0/ThirdPartyNotices.txt',
    'third_party/ORT-Additional.txt',
  ],
  ['Preact', 'https://github.com/preactjs/preact', 'node_modules/preact/LICENSE'],
  ['Lucide icons', 'https://github.com/lucide-icons/lucide', 'node_modules/lucide-preact/LICENSE'],
  ['exifr', 'https://github.com/MikeKovarik/exifr', 'node_modules/exifr/LICENSE'],
  [
    'jpeg-js 0.4.4 · 分条编码改编',
    'https://github.com/jpeg-js/jpeg-js',
    'node_modules/jpeg-js/LICENSE',
  ],
  ['heic-to 1.2.1 · LGPL v3+', 'https://github.com/hoppergee/heic-to', 'third_party/LGPL-HEIC.txt'],
  ['GNU GPL v3', 'https://www.gnu.org/licenses/gpl-3.0.html', 'third_party/GPL3.txt'],
]
if (fs.existsSync(root + 'demo')) throw Error('Unexpected sample gallery in release')
let credits = `<!DOCTYPE html><html lang="zh-Hans"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><title>年度影像 · 来源与许可</title><style>body{max-width:740px;margin:32px auto;padding:0 18px;color:#153b32;font:16px/1.8 system-ui,sans-serif}details{border-top:1px solid #ccd6cf;padding:14px 0}summary{cursor:pointer;font-weight:bold}a{color:#126a53}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.6 monospace}li{overflow-wrap:anywhere}</style></head><body><h1>年度影像</h1><p>浏览器版 ${require('../package.json').version} · 本机处理</p><p>应用沿用了 <a href="https://github.com/Haocong-Yu2004/Yearly-photo-creator">Yearly Photo Creator</a> 的项目思路和本地观鸟版的嵌入式排版设计。照片、预览和勾选保存在当前设备。使用系统分享、打开外部链接或由系统下载云端原图时，按相应服务的设置处理。</p><h2>封面作品</h2><p>《2026 年度鸟图》由相册主人选定的 166 张照片排成。封面体验从一张 1400 × 1400 像素的成片预览读取各个格子，不附带单张原片、拍摄位置或原始文件名。未经许可请勿另行分发。</p><h2>识别模型与软件</h2>
<p>场景模型取自 <a href="https://huggingface.co/onnx-community/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX">TinyCLIP ONNX</a>，抽取量化图像编码器并加入预先计算的多组题材特征。观鸟加强使用以半精度储存卷积权重的 OpenCV Zoo YOLOX-S，计算时转回单精度。分类和定位可能有误，请以人工复核为准。</p>
<p>HEIC 回退组件 heic-to 原样保存在 engine/heic.js，按 LGPL 3 或更新版本授权，可独立替换。对应版本的 <a href="https://registry.npmjs.org/heic-to/-/heic-to-1.2.1.tgz">源码和构建文件</a>、<a href="https://github.com/strukturag/libheif">libheif 源码</a>可分别获取。JPEG 分条编码保留原有版权声明，改编了图像分块接口。</p>`
for (let [n, link, f] of legal) {
  const license =
    read(f) +
    (n.startsWith('jpeg-js') ? '\n' + read('dist/engine/lines.js').split('var btoa =')[0] : '')
  credits +=
    '<details><summary>' +
    escape(n) +
    '</summary><a href="' +
    link +
    '">项目出处</a><pre>' +
    escape(license) +
    '</pre></details>'
}
fs.writeFileSync(root + 'credits.html', credits + '</body></html>')
// Version the two boot resources together. A prior offline worker can otherwise
// supply yesterday's UI after a release. /open also works for the very first update.
const bootHash = crypto
  .createHash('sha256')
  .update(read(root + 'studio.js'))
  .update(read(root + 'style.css'))
  .digest('hex')
  .slice(0, 14)
const page = read('src/index.html')
  .replace('./studio.js"', './studio.js?rev=' + bootHash + '"')
  .replace('./style.css"', './style.css?rev=' + bootHash + '"')
for (const pageName of ['index.html', 'open.html']) fs.writeFileSync(root + pageName, page)
const paths = require('./assets.cjs').output.filter(p => p !== 'sw.js' && p !== 'assets.json')
const hash = crypto.createHash('sha256').update(read('src/sw.js'))
for (const name of paths) hash.update(name).update(fs.readFileSync(root + name))
const version = hash.digest('hex').slice(0, 14)
paths.push('assets.json')
fs.writeFileSync(root + 'assets.json', JSON.stringify(paths))
fs.writeFileSync(
  root + 'sw.js',
  read('src/sw.js')
    .replace('__VERSION__', version)
    .replace('__BOOT__', bootHash)
    .replace('__ASSETS__', JSON.stringify(paths))
)
console.log('PWA release', version, paths.length, 'files cached')
if (process.argv.includes('--offline')) {
  fs.mkdirSync('build', { recursive: true })
  // A local file has an opaque origin. Inline ORT's JS loader into the classic worker,
  // passing the wasm binary via postMessage so the worker never imports a blob URL.
  const lib = 'node_modules/onnxruntime-web/dist/'
  let initializer = read(lib + 'ort-wasm-simd-threaded.mjs').split(
    'export default ortWasmThreaded'
  )[0]
  initializer = initializer
    .replace(
      '(new URL("ort-wasm-simd-threaded.wasm",import.meta.url)).href',
      '"ort-wasm-simd-threaded.wasm"'
    )
    .replaceAll('import.meta.url', 'self.location.href')
  const ort = read(lib + 'ort.wasm.bundle.min.mjs')
    .replace('(await import(/*webpackIgnore:true*/e)).default', 'ortWasmThreaded')
    .replaceAll('import.meta.url', 'self.location.href')
  if (ort.includes('await import(/*webpackIgnore:true*/e)') || !ort.includes('=>ortWasmThreaded,'))
    throw Error('Unknown ORT build')
  const src = read('src/engine.mjs').replace(
    "'onnxruntime-web/dist/ort.wasm.bundle.min.mjs'",
    "'./ort-local.mjs'"
  )
  const esbuild = require('esbuild')
  fs.writeFileSync('build/ort-local.mjs', ort)
  const prog = esbuild.buildSync({
    stdin: { contents: src, resolveDir: path.resolve('build') },
    format: 'iife',
    platform: 'browser',
    bundle: true,
    write: false,
    minify: true,
    target: ['safari15.4', 'chrome99'],
  })
  const worker = Buffer.from(initializer + '\n' + prog.outputFiles[0].text)
  const out = fs.openSync('build/annual-offline.html', 'w')
  let html = read('src/index.html')
    .replace(/<link rel="(apple-touch-icon|manifest|icon)"[^>]*>/g, '')
    .replace(
      '<link rel="stylesheet" href="./style.css">',
      () => '<style>' + read(root + 'style.css') + '</style>'
    )
    .split('<script src="./studio.js"></script>')[0]
  fs.writeSync(out, html + '<script type="application/octet-stream" id="asset-map"></script>\n')
  for (const name of paths) {
    if (
      ['index.html', 'assets.json', 'manifest.webmanifest', 'studio.js', 'style.css'].includes(name)
    )
      continue
    fs.writeSync(
      out,
      '<script type="application/octet-stream" id="asset:' +
        name +
        '">' +
        (name === 'engine/infer.js' ? worker : fs.readFileSync(root + name)).toString('base64') +
        '</script>\n'
    )
  }
  fs.writeSync(
    out,
    '<script>' +
      read(root + 'studio.js').replace(/<\/script/gi, '<\\/script') +
      '</script></body></html>'
  )
  fs.closeSync(out)
  console.log('Offline', fs.statSync('build/annual-offline.html').size)
}
