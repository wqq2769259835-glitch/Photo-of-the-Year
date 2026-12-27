// Only the explicit release inputs belong in the deployed app and offline HTML.
const inputs = [
  'apple.png',
  'cover-layout.json',
  'icon-192.png',
  'icon-512.png',
  'share-qr.png',
  'showcase.jpg',
  'engine/birds.onnx',
  'engine/scene.onnx',
]
const output = [
  ...inputs,
  'assets.json',
  'credits.html',
  'index.html',
  'open.html',
  'manifest.webmanifest',
  'mark.svg',
  'studio.js',
  'style.css',
  'sw.js',
  'engine/core.wasm',
  'engine/heic.js',
  'engine/infer.js',
  'engine/lines.js',
  'engine/loader.js',
].sort()

module.exports = { inputs, output }
