import deployed from '../revision.mjs'
const valid = (name) => /^[\w-]+\/[\w.-]+$/.test(name) && !name.includes('..') && !name.endsWith('/.')
const sha = (s) => /^[a-f0-9]{40}$/.test(s)
export function expiry(value, now = Date.now()) {
  if (value === 'none') return { unlimited: true, warning: null }
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value) || !Number.isFinite(Date.parse(value)))
    return null
  const days = Math.ceil((Date.parse(value) - now) / 86400000)
  return { at: value, days: Math.max(0, days), warning: [0, 1, 7, 30].find((n) => days <= n) ?? null }
}
export function automation(env) {
  const repo = env.RULES_REPO || env.ACTIONS_REPO
  return {
    configured: !!env.ACTIONS_TOKEN && valid(repo),
    repo,
    github: expiry(env.ACTIONS_TOKEN_EXPIRES),
    deploy: expiry(env.DEPLOY_TOKEN_EXPIRES),
  }
}
export async function actions(req, env, request = fetch) {
  const send = (data, status = 200) =>
    Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
  const { repo, configured } = automation(env)
  if (!configured) return send({}, 412)
  const x = await req.json().catch(() => null)
  if (!['test', 'build', 'sync', 'target', 'inspect'].includes(x?.kind)) return send({}, 400)
  let expires
  async function get(path, body) {
    const res = await request('https://api.github.com/' + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'clash-config-hub',
        Authorization: 'Bearer ' + env.ACTIONS_TOKEN,
        'Content-Type': 'application/json',
      },
      body: body && JSON.stringify(body),
    })
    if (!res.ok) throw Error(String(res.status))
    expires = res.headers.get('github-authentication-token-expiration') || expires
    return body ? null : res.json()
  }
  try {
    const base = 'repos/' + repo
    const r = await get(base)
    if (r.full_name !== repo || !r.id || !r.default_branch) return send({}, 409)
    const branch = r.default_branch
    if (x.kind === 'test') {
      const user = await get('user')
      if (user.login !== repo.split('/')[0]) return send({}, 424)
      const workflow = await get(base + '/actions/workflows/hub.yml')
      if (workflow.state !== 'active') return send({}, 424)
      return send({ repo, expires })
    }
    const head = async (name, ref) =>
      (await get('repos/' + name + '/commits/' + encodeURIComponent(ref))).sha
    const revision = await head(repo, branch)
    if (!sha(revision)) return send({}, 409)
    if (x.kind === 'target')
      return send({
        branch,
        sha: revision,
        r: { id: r.id, full_name: repo, parent: r.parent && { full_name: r.parent.full_name } },
      })
    if (x.sha !== revision || x.branch !== branch) return send({}, 409)
    if (x.kind === 'inspect') {
      const up = env.HUB_UPSTREAM || r.parent?.full_name
      const from = env.HUB_UPSTREAM ? deployed : revision
      if (!valid(up) || !sha(from)) return send({}, 409)
      const next = await head(up, env.HUB_BRANCH || branch)
      if (!sha(next)) return send({}, 409)
      if (from === next) return send({ next, from })
      const cmp = await get('repos/' + up + '/compare/' + from + '...' + next)
      return send({
        next,
        from,
        status: cmp.status,
        total_commits: cmp.total_commits,
        files:
          cmp.files?.map(({ filename, previous_filename }) => ({ filename, previous_filename })) || [],
      })
    }
    if (x.kind === 'build') {
      const state = await (await env.CONFIG.get('templates.json'))?.json()
      const j = state?.job
      if (
        !j ||
        j.phase !== 'waiting' ||
        Date.now() - j.at >= 900000 ||
        !j.task ||
        j.task !== x.task ||
        j.sha !== revision ||
        j.branch !== branch ||
        j.repo !== repo ||
        j.id !== String(r.id)
      )
        return send({}, 409)
    } else {
      const up = env.HUB_UPSTREAM || r.parent?.full_name
      if (!valid(up) || !sha(x.task) || (await head(up, env.HUB_BRANCH || branch)) !== x.task)
        return send({}, 409)
    }
    await get(base + '/actions/workflows/hub.yml/dispatches', {
      ref: branch,
      inputs: { operation: x.kind, task: x.task, worker: new URL(req.url).origin },
    })
    return send({ ok: true })
  } catch (e) {
    return send({}, ['401', '403', '404'].includes(e.message) ? 424 : 502)
  }
}
