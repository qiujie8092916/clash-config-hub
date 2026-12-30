import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync, unlinkSync } from 'node:fs'
const path = '.local/worker.mjs'
const mock = !existsSync(path)
const env = process.env
const network = globalThis.fetch
const repo = 'demo/hub'
try {
  if (mock) {
    mkdirSync('.local', { recursive: true })
    writeFileSync(path, 'export default {}')
  }
  process.env = { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_API_TOKEN: 'mock', HUB_FORK: repo }
  let stored = null,
    writes = 0
  globalThis.fetch = async (url, opt) => {
    if (url.endsWith('/settings'))
      return stored
        ? Response.json({ success: true, result: { bindings: stored } })
        : Response.json({ errors: [{ code: 10007 }] }, { status: 404 })
    if (opt.method === 'PUT') {
      const { bindings, keep_bindings } = JSON.parse(opt.body.get('metadata'))
      assert(keep_bindings.includes('secret_text'))
      if (stored)
        assert.deepEqual(
          bindings.map((b) => b.name),
          ['CONFIG'],
        )
      else stored = bindings
      writes++
    }
    return Response.json({ success: true })
  }
  const run = () => import('../scripts/deploy.mjs?case=' + randomUUID())
  await assert.rejects(run(), /ADMIN_PASSWORD/)
  process.env.ADMIN_PASSWORD = randomUUID()
  await run()
  const token = stored.find((b) => b.name === 'DOWNLOAD_TOKENS').text
  assert.equal(token.length, 32)
  assert.notEqual(token, process.env.ADMIN_PASSWORD)
  delete process.env.ADMIN_PASSWORD
  await run()
  process.env.HUB_FORK = 'another/fork'
  await assert.rejects(run(), /ownership/)
  assert.equal(writes, 2)
  console.log('PASS bootstrap, secret preservation and collision refusal')
} finally {
  process.env = env
  globalThis.fetch = network
  if (mock) unlinkSync(path)
}
