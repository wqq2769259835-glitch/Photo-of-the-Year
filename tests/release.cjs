const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto'),
  assert = require('node:assert/strict')
const dist = path.resolve('dist')
const read = p => fs.readFileSync(path.join(dist, p))
const paths = [
  'apple.png',
  'assets.json',
  'cover-layout.json',
  'credits.html',
  'engine/birds.onnx',
  'engine/core.wasm',
  'engine/heic.js',
  'engine/infer.js',
  'engine/lines.js',
  'engine/loader.js',
  'engine/scene.onnx',
  'icon-192.png',
  'icon-512.png',
  'index.html',
  'open.html',
  'manifest.webmanifest',
  'mark.svg',
  'share-qr.png',
  'showcase.jpg',
  'studio.js',
  'style.css',
  'sw.js',
]
const all = fs
  .readdirSync(dist, { recursive: true })
  .filter(f => fs.statSync(path.join(dist, f)).isFile())
  .map(f => f.replaceAll('\\', '/'))
  .sort()
assert.deepEqual(all, paths.slice().sort())
assert.deepEqual(
  JSON.parse(read('assets.json')).sort(),
  all.filter(x => x !== 'sw.js')
)
assert(read('index.html').equals(read('open.html')))
const rev = read('index.html')
  .toString()
  .match(/studio\.js\?rev=([a-f0-9]+)/)[1]
assert(
  read('sw.js').toString().includes(rev) &&
    read('index.html')
      .toString()
      .includes('style.css?rev=' + rev)
)
const coverHash = crypto.createHash('sha256').update(read('showcase.jpg')).digest('hex')
assert.equal(coverHash, '79daf277ef8081ab6da6c5b53a0ba1c5129fdeac930e89ff815dff88bc1062e5')
const g = JSON.parse(read('cover-layout.json'))
assert.deepEqual(Object.keys(g).sort(), ['colors', 'rects'])
assert(g.colors.length === 5 && g.colors.every(t => /^#[0-9A-F]{6}$/i.test(t)))
assert(
  g.rects.length === 166 &&
    g.rects.every(row => row.length === 4 && row.every(t => Number.isFinite(t) && t >= 0 && t <= 1))
)
const red =
  /[A-Z]:[\\/](?:Users|photo)[\\/]|\/(?:home|Users)\/[a-z0-9._-]+\/|p_[0-9a-f]{32}|\.codex[\\/]|demo\/photos|\.yphoto|\.thumb\.jpg|mixed-gallery|github_pat_|appgprj_/i
const expected = {
  'engine/birds.onnx': '08a0e5db87175a175a15d4dd09223309020abbaa0b03b2d2d2b6973ecd81ae7e',
  'engine/scene.onnx': '7ee1524b61beedf3e411fc9ae2837f108242b3c5aff8685f8cdd82a196575aa7',
  'share-qr.png': '266145e93700a167e574d9decc6ca03d585f25baeb42381b9aa409351fdf08fd',
}
for (const [name, digest] of Object.entries(expected)) {
  assert.equal(crypto.createHash('sha256').update(read(name)).digest('hex'), digest, name)
}
let total = 0
for (const file of all) {
  const b = read(file)
  assert(b.length > 0 && b.length < 25 * 1024 * 1024, file)
  if (red.test(b.toString('latin1')) || (b.length < 500000 && red.test(b.toString('utf8'))))
    throw new Error('Unwanted data in ' + file)
  total += b.length
}
const scan = fs.readFileSync('build/annual-offline.html', 'utf8')
assert(!red.test(scan) && !scan.includes('id="asset:demo/'))
for (const asset of [
  'engine/birds.onnx',
  'engine/scene.onnx',
  'engine/core.wasm',
  'engine/infer.js',
  'engine/lines.js',
  'showcase.jpg',
]) {
  assert(scan.includes('id="asset:' + asset + '"'), 'Missing offline asset ' + asset)
}
console.log(
  'release check OK:',
  all.length,
  'static files,',
  total,
  'bytes. Cover matches, 166 anonymous rectangles, no gallery/roster/local paths.'
)
