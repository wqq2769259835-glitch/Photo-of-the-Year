import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { previewServer } from '../scripts/serve.cjs'
import { output } from '../scripts/assets.cjs'

test('preview serves all app assets, update entry and credits but no private paths', async t => {
  const server = previewServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(done => server.close(done)))
  const base = 'http://127.0.0.1:' + server.address().port
  const get = (file, method = 'GET') => fetch(base + file, { method })
  const home = await (await get('/')).text()
  assert.match(home, /年度影像/)
  assert.equal(await (await get('/open')).text(), home)
  assert.match(await (await get('/credits')).text(), /来源与许可/)
  for (const name of output) {
    const res = await get('/' + name + '?rev=test', 'HEAD')
    assert.equal(res.status, 200, name)
    assert.ok(Number(res.headers.get('content-length')) > 0, name)
    if (name.endsWith('.wasm')) assert.equal(res.headers.get('content-type'), 'application/wasm')
  }
  for (const file of [
    '/.git/config',
    '/package.json',
    '/public/',
    '/src/main.jsx',
    '/unlisted.jpeg',
  ]) {
    assert.equal((await get(file)).status, 404)
  }
  assert.equal((await get('/', 'POST')).status, 405)
})
