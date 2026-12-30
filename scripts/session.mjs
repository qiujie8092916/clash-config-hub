const name = '__Secure-hub-session'
const key = 'admin-sessions.json'
const idle = 15 * 60 * 1000
const cookie = token => name + '=' + token + '; Path=/admin; Secure; HttpOnly; SameSite=Strict' +
  (token ? '' : '; Max-Age=0')

async function identifier(token, password) {
  const bytes = new TextEncoder().encode(JSON.stringify([token, password]))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    b => b.toString(16).padStart(2, '0')).join('')
}

// Return null only for an authenticated request to an existing UI endpoint.
export async function session(req, env, allowed, reply) {
  const url = new URL(req.url)
  const endpoint = url.pathname === '/admin/session'
  const auth = req.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1]
  const origin = req.headers.get('Origin')
  if ((origin && origin !== url.origin) || (!origin && req.method !== 'GET')) return reply(403)
  if (!endpoint && auth) return await allowed(auth, env.ADMIN_PASSWORD) ? null : reply(403)
  if (req.headers.get('X-Hub-Session') !== '1' || !(env.ADMIN_PASSWORD?.length >= 32)) return reply(403)
  if (endpoint && !['POST','PUT','DELETE'].includes(req.method)) return reply(405)
  const login = endpoint && req.method === 'POST'
  const logout = endpoint && req.method === 'DELETE'
  if (login && !await allowed(auth, env.ADMIN_PASSWORD)) return reply(403)
  const token = req.headers.get('Cookie')?.split(';').map(s => s.trim())
    .find(s => s.startsWith(name + '='))?.slice(name.length + 1)
  const old = /^[a-f0-9-]{36}$/.test(token) ? await identifier(token, env.ADMIN_PASSWORD) : null
  if (!login && !old) return reply(401)
  const fresh = login ? crypto.randomUUID() : token
  const id = login ? await identifier(fresh, env.ADMIN_PASSWORD) : old
  for (let attempt = 0; attempt < 3; attempt++) {
    const obj = await env.CONFIG.get(key)
    const now = Date.now()
    const rows = obj ? (await obj.json()).filter(row => row.expires > now) : []
    if (!login && !rows.some(row => row.id === old)) return reply(401)
    if (!endpoint) return null
    const next = rows.filter(row => row.id !== old)
    if (!logout) next.push({ id, expires: now + idle })
    const onlyIf = obj ? { etagMatches: obj.etag } : { etagDoesNotMatch: '*' }
    if (await env.CONFIG.put(key, JSON.stringify(next.slice(-32)), { onlyIf }))
      return reply(204, null, 'text/plain', login || logout ? { 'Set-Cookie': cookie(logout ? '' : fresh) } : {})
  }
  return reply(409)
}
