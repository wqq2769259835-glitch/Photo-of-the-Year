const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
const { inputs, output } = require('./assets.cjs')

const root = path.resolve(__dirname, '..')
process.chdir(root)
const dist = path.join(root, 'dist')
const deps = path.join(root, 'node_modules')

// Never sweep a user's working files into a web build, cache or download.
for (const folder of [dist, path.join(dist, 'engine')]) {
  fs.mkdirSync(folder, { recursive: true })
  if (fs.lstatSync(folder).isSymbolicLink()) throw Error('Unexpected link in dist')
  for (const name of fs.readdirSync(folder, { withFileTypes: true })) {
    const rel = path.relative(dist, path.join(folder, name.name)).replaceAll('\\', '/')
    if (rel === 'engine' && name.isDirectory()) continue
    if (!name.isFile() || !output.includes(rel)) {
      throw Error('Unexpected item in dist (move it elsewhere first): ' + rel)
    }
  }
}

const copy = (from, to) => fs.copyFileSync(from, path.join(dist, to))
for (const file of inputs) copy(path.join('public', file), file)
for (const file of ['style.css', 'manifest.webmanifest', 'mark.svg'])
  copy(path.join('src', file), file)
copy(path.join(deps, 'onnxruntime-web/dist/ort-wasm-simd-threaded.mjs'), 'engine/loader.js')
copy(path.join(deps, 'onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'), 'engine/core.wasm')
copy(path.join(deps, 'heic-to/dist/csp/heic-to.js'), 'engine/heic.js')

function bundle(from, to, format) {
  const imports = ['onnxruntime-web/dist/ort.wasm.bundle.min.mjs', 'exifr/dist/lite.esm.mjs']
  esbuild.buildSync({
    bundle: true,
    format,
    target: ['safari15.4', 'chrome99', 'firefox108'],
    jsx: 'automatic',
    jsxImportSource: 'preact',
    minify: true,
    legalComments: 'inline',
    logLevel: 'warning',
    alias: Object.fromEntries(imports.map(i => [i, path.join(deps, i)])),
    entryPoints: [path.join('src', from)],
    outfile: path.join(dist, to),
  })
}
bundle('engine.mjs', 'engine/infer.js', 'esm')
bundle('main.jsx', 'studio.js', 'iife')
require('./jpeg-worker.cjs')
require('./package-static.cjs')
