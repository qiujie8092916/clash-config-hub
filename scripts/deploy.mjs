import { readFileSync } from 'node:fs'
const { CLOUDFLARE_ACCOUNT_ID: id, CLOUDFLARE_API_TOKEN: token } = process.env
if (!/^[a-f0-9]{32}$/.test(id) || !token) throw Error('Missing account or token')
const config = readFileSync('wrangler.toml', 'utf8')
const get = (k) => config.match(new RegExp('^' + k + ' = "([a-z0-9-]+)"$', 'm'))[1]
const worker = process.env.HUB_WORKER || get('name')
const bucket = process.env.HUB_BUCKET || get('bucket_name')
if (![worker, bucket].every((x) => /^[a-z0-9-]+$/.test(x))) throw Error('Invalid resource names')
const api = 'https://api.cloudflare.com/client/v4/accounts/' + id + '/workers/scripts/' + worker
async function call(path, method, body, json = false) {
  const res = await fetch(api + path, {
    method,
    body,
    redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + token,
      ...(json ? { 'Content-Type': 'application/json' } : {}),
    },
  })
  const result = await res.json()
  if (!res.ok || !result.success)
    throw Error(
      method + ' ' + path + ' ' + res.status + ' ' + result.errors.map((e) => e.code).join(','),
    )
}
const settings = ['HUB_UPSTREAM', 'HUB_BRANCH', 'RULES_REPO', 'RULES_URL']
  .filter((k) => process.env[k])
  .map((name) => ({ name, type: 'plain_text', text: process.env[name] }))
const fork = process.env.HUB_FORK
if (fork) {
  const res = await fetch(api + '/settings', {
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + token },
  })
  const data = await res.json()
  if (res.status === 404 && data.errors?.some((e) => e.code === 10007)) {
    const password = process.env.ADMIN_PASSWORD
    if (!/^[A-Za-z0-9_-]{32,128}$/.test(password || ''))
      throw Error('Set a strong ADMIN_PASSWORD secret first')
    settings.push(
      { name: 'ADMIN_PASSWORD', type: 'secret_text', text: password },
      { name: 'DOWNLOAD_TOKENS', type: 'secret_text', text: crypto.randomUUID().replaceAll('-', '') },
      { name: 'ACTIONS_REPO', type: 'plain_text', text: fork },
    )
  } else {
    const bindings = data.result?.bindings || []
    const has = (name) => bindings.some((b) => b.type === 'secret_text' && b.name === name)
    if (
      !res.ok ||
      !data.success ||
      !has('ADMIN_PASSWORD') ||
      !has('DOWNLOAD_TOKENS') ||
      !bindings.some((b) => b.name === 'CONFIG' && b.bucket_name === bucket) ||
      !bindings.some((b) => b.name === 'ACTIONS_REPO' && b.text === fork)
    )
      throw Error(
        'Cannot verify existing Worker ownership or bindings. Check HUB_WORKER, HUB_BUCKET and ACTIONS_REPO.',
      )
  }
}
const form = new FormData()
form.append(
  'metadata',
  JSON.stringify({
    main_module: 'worker.mjs',
    compatibility_date: get('compatibility_date'),
    bindings: [{ name: 'CONFIG', type: 'r2_bucket', bucket_name: bucket }, ...settings],
    keep_bindings: ['secret_text', 'plain_text'],
    observability: { enabled: false },
  }),
)
form.append(
  'worker.mjs',
  new Blob([readFileSync('.local/worker.mjs')], { type: 'application/javascript+module' }),
  'worker.mjs',
)
await call('', 'PUT', form)
await call('/subdomain', 'POST', JSON.stringify({ enabled: true, previews_enabled: false }), true)
