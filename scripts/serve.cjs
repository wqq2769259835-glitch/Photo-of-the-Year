// This is a loopback preview of the public build, never a file server for the checkout.
const { createServer } = require('node:http')
const { readFile } = require('node:fs/promises')
const path = require('node:path')
const { output } = require('./assets.cjs')
const base = path.resolve(__dirname, '../dist')
const routes = new Map(output.map(name => ['/' + name, name]))
routes.set('/', 'index.html')
routes.set('/open', 'open.html')
routes.set('/credits', 'credits.html')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
  '.onnx': 'application/octet-stream',
}

function previewServer() {
  return createServer(async (req, res) => {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end()
      return
    }
    const file = routes.get(req.url.split('?')[0])
    if (!file) return res.writeHead(404).end()
    try {
      const data = await readFile(path.join(base, file))
      res.writeHead(200, {
        'Content-Type': mime[path.extname(file)],
        'Content-Length': data.byteLength,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(req.method === 'HEAD' ? undefined : data)
    } catch {
      res.writeHead(404).end('Missing build output. Run npm run build:web first.')
    }
  })
}

module.exports = { previewServer }
if (require.main === module) {
  const port = Number(process.env.PORT || 4173)
  const server = previewServer()
  server.listen(port, '127.0.0.1', () => {
    console.log('年度影像  http://127.0.0.1:' + server.address().port + '/')
  })
}
