import assert from 'node:assert/strict'
import { actions, automation, expiry } from '../scripts/actions.mjs'
assert.deepEqual(expiry('none'), { unlimited: true, warning: null })
assert.equal(expiry(''), null)
assert.equal(expiry('invalid'), null)
const repo = 'owner/test',
  branch = 'main',
  sha = 'a'.repeat(40),
  next = 'b'.repeat(40)
const job = { task: 'job1', phase: 'waiting', at: Date.now(), id: '123', repo, branch, sha }
const env = {
  ACTIONS_REPO: repo,
  ACTIONS_TOKEN: 'dummy-secret',
  CONFIG: { get: async () => Response.json({ job }) },
}
const sent = []
async function mock(url, opts) {
  assert.equal(opts.redirect, 'manual')
  assert.equal(opts.headers.Authorization, 'Bearer dummy-secret')
  assert.equal(new URL(url).origin, 'https://api.github.com')
  if (opts.body) {
    sent.push({ url, ...JSON.parse(opts.body) })
    return new Response(null, { status: 204 })
  }
  if (url.endsWith('/parent/test/compare/' + sha + '...' + next))
    return Response.json({
      status: 'ahead',
      total_commits: 1,
      files: [{ filename: 'app', patch: 'omit' }],
    })
  if (url.endsWith('/user')) return Response.json({ login: 'owner' })
  if (url.endsWith('/hub.yml')) return Response.json({ state: 'active' })
  if (url.endsWith('/main')) return Response.json({ sha: url.includes('parent/') ? next : sha })
  return Response.json({
    id: 123,
    full_name: repo,
    default_branch: branch,
    parent: { full_name: 'parent/test' },
  })
}
async function call(kind, task, api = mock) {
  const req = new Request('https://example.org/admin/actions', {
    method: 'POST',
    body: JSON.stringify({
      kind,
      task,
      sha,
      branch,
      repo: 'bogus/other',
      worker: 'https://invalid.test',
    }),
  })
  return actions(req, env, api)
}
assert(!JSON.stringify(automation(env)).includes(env.ACTIONS_TOKEN))
for (const [days, warning] of [
  [31, null],
  [30, 30],
  [7, 7],
  [1, 1],
  [0, 0],
  [-1, 0],
])
  assert.equal(expiry('2027-01-01T00:00:00Z', Date.UTC(2027, 0, 1) - days * 86400000).warning, warning)
assert.equal((await call('test')).status, 200)
assert.equal((await call('target')).status, 200)
assert.equal((await call('test', null, async () => new Response(null, { status: 401 }))).status, 424)
assert.equal((await call('build', 'invalid')).status, 409)
assert.equal((await call('sync', sha)).status, 409)
assert.equal((await call('arbitrary')).status, 400)
assert.deepEqual(await (await call('inspect')).json(), {
  next,
  from: sha,
  status: 'ahead',
  total_commits: 1,
  files: [{ filename: 'app' }],
})
assert.equal(sent.length, 0)
for (const [kind, task] of [
  ['build', 'job1'],
  ['sync', next],
]) {
  assert.equal((await call(kind, task)).status, 200)
  assert.deepEqual(sent.pop(), {
    url: 'https://api.github.com/repos/owner/test/actions/workflows/hub.yml/dispatches',
    ref: branch,
    inputs: { operation: kind, task, worker: 'https://example.org' },
  })
}
env.RULES_REPO = repo
env.HUB_UPSTREAM = 'parent/test'
assert.equal((await call('sync', next)).status, 200)
console.log('Managed Actions dispatch and expiry tests passed')
