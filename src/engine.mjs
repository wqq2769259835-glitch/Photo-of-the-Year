// Worker. All model weights arrive via transferred buffers, never a third-party URL.
import { env, InferenceSession, Tensor } from 'onnxruntime-web/dist/ort.wasm.bundle.min.mjs'
let encoder, detector
env.wasm.numThreads = 1
env.wasm.proxy = false
env.logLevel = 'error'
const options = {
  executionProviders: ['wasm'],
  graphOptimizationLevel: 'all',
  enableCpuMemArena: true,
  enableMemPattern: true,
}
function birdBox(data, rw, rh) {
  let idx = -1,
    best = 0.16
  for (let i = 0; i < 8400; i++) {
    const score = data[85 * i + 4] * data[85 * i + 19]
    if (score > best) {
      best = score
      idx = i
    }
  }
  if (idx < 0) return null
  const scale = idx < 6400 ? 8 : idx < 8000 ? 16 : 32,
    count = 640 / scale,
    cell = idx - (scale === 8 ? 0 : scale === 16 ? 6400 : 8000)
  const off = idx * 85,
    x = (data[off] + (cell % count)) * scale,
    y = (data[off + 1] + Math.floor(cell / count)) * scale
  const w = Math.exp(data[off + 2]) * scale,
    h = Math.exp(data[off + 3]) * scale
  const b = [(x - w / 2) / rw, (y - h / 2) / rh, (x + w / 2) / rw, (y + h / 2) / rh, best].map(t =>
    Math.min(1, Math.max(0, t))
  )
  return b[2] - b[0] < 0.015 || b[3] - b[1] < 0.015 ? null : b
}
function pixels(data, size, bgr) {
  const n = size * size,
    output = new Float32Array(3 * n)
  for (let c = 0; c < 3; c++) {
    const scale = bgr ? 1 : 1 / (255 * [0.26862954, 0.26130258, 0.27577711][c])
    const base = bgr ? 0 : 255 * [0.48145466, 0.4578275, 0.40821073][c]
    const channel = bgr ? 2 - c : c
    for (let i = 0; i < n; i++) output[i + n * c] = (data[i * 4 + channel] - base) * scale
  }
  return new Tensor('float32', output, [1, 3, size, size])
}
self.onmessage = async ({ data: d }) => {
  const id = d.id
  try {
    if (d.cmd === 'load') {
      if (d.loader) env.wasm.wasmPaths = { mjs: d.loader }
      if (d.wasm) env.wasm.wasmBinary = new Uint8Array(d.wasm)
      if (d.scene) encoder = await InferenceSession.create(new Uint8Array(d.scene), options)
      if (d.deep) detector = await InferenceSession.create(new Uint8Array(d.deep), options)
      self.postMessage({ id, ok: true })
      return
    }
    let raw = null,
      box = null
    if (d.main) {
      let t = pixels(d.main, 224, false)
      const z = await encoder.run({ pixel_values: t }, ['topics'])
      raw = Array.from(z.topics.data)
      t.dispose()
      z.topics.dispose()
      if (!raw.every(Number.isFinite) || raw.length !== 24) throw Error('场景评分无效')
    }
    if (d.wide && detector) {
      let t = pixels(d.wide, 640, true)
      const z = await detector.run({ images: t })
      box = birdBox(z.output.data, d.rw, d.rh)
      t.dispose()
      z.output.dispose()
    }
    self.postMessage({ id, ok: true, raw, box })
  } catch (e) {
    self.postMessage({ id, error: String(e?.message || e).slice(0, 265) })
  }
}
