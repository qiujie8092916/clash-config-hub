import { check, sources } from './render.mjs'
export const targets = ['surge.conf', 'loon.conf']
export function nativeHeader(file, groups, input) {
  const loon = file === 'loon.conf'
  check(targets.includes(file))
  const list = sources(input),
    names = new Set(groups.map((g) => g.name))
  const remotes = [],
    filters = [],
    policies = []
  function reserve(name) {
    check(!names.has(name))
    names.add(name)
    return name
  }
  const ids = list.map((p, i) => {
    const url = p[loon ? 'loonUrl' : 'surgeUrl'] || p.url
    check(typeof url === 'string' && !/[\s,"\\#]/.test(url) && new URL(url).protocol === 'https:')
    const name = reserve('HubSource' + (i + 1))
    if (loon) remotes.push(name + ' = ' + url + ',enabled=true')
    else {
      check(!/[",\\\r\n]/.test(p.prefix || ''))
      remotes.push(
        name +
          ' = select,policy-path=' +
          url +
          ',update-interval=' +
          (p.interval || 7200) +
          (p.prefix ? ',external-policy-name-prefix="' + p.prefix + '"' : ''),
      )
    }
    return name
  })
  for (const [i, g] of groups.entries()) {
    check(!/[\r\n,=]/.test(g.name))
    if (g.type === 'url-test')
      check(
        /^https?:\/\/[^,\s]+$/.test(g.url) &&
          Number.isFinite(g.interval) &&
          Number.isFinite(g.tolerance),
      )
    const args = [g.type, ...(g.proxies || [])]
    if (g.use) {
      const re = g.filter || '.*'
      check(!/["\r\n]/.test(re))
      if (loon)
        for (const id of ids) {
          if (!g.filter) {
            args.push(id)
            continue
          }
          const label = reserve(id + 'Filter' + i)
          filters.push(label + ' = NameRegex,' + id + ',FilterKey="' + re + '"')
          args.push(label)
        }
      else args.push('include-other-group="' + ids.join(',') + '"', 'policy-regex-filter="' + re + '"')
    }
    if (g.type === 'url-test')
      args.push('url=' + g.url, 'interval=' + g.interval, 'tolerance=' + g.tolerance)
    policies.push(g.name + ' = ' + args.join(','))
  }
  return [
    '[General]',
    '[Proxy]',
    ...(loon
      ? ['[Remote Proxy]', ...remotes, '[Remote Filter]', ...filters, '[Proxy Group]']
      : ['[Proxy Group]', ...remotes]),
    ...policies,
    '[Rule]',
    '',
  ].join('\n')
}
export async function storeRules(req, bucket, reply) {
  const digest = req.headers.get('X-Rules-Digest'),
    len = Number(req.headers.get('Content-Length'))
  if (
    !/^[a-f0-9]{64}$/.test(digest) ||
    !req.body ||
    !Number.isSafeInteger(len) ||
    len < 1 ||
    len > 32000000
  )
    return reply(400)
  try {
    await bucket.put('rules/' + digest, req.body, { sha256: digest })
    return reply(200, 'saved')
  } catch {
    return reply(422)
  }
}
export async function attachRules(bucket, b) {
  if (!b.native) return
  check(
    /^[a-f0-9]{64}$/.test(b.native.digest) &&
      b.native.count >= b.desktop.rules.length - (b.native.empty || 0),
  )
  check(await bucket.head('rules/' + b.native.digest))
}
export function advanceNative(state, b) {
  if (!b.native) return
  state.clients ??= {}
  for (const file of targets) {
    try {
      nativeHeader(file, b.desktop['proxy-groups'], {
        providers: [
          {
            name: 'sample',
            url: 'https://mock.invalid/a',
            surgeUrl: 'https://mock.invalid/b',
            loonUrl: 'https://mock.invalid/c',
          },
        ],
      })
      state.clients[file] = {
        version: b.version,
        groups: b.desktop['proxy-groups'],
        digest: b.native.digest,
      }
    } catch {}
  }
}
export function available(state, input) {
  const result = {}
  if (input)
    for (const file of targets) {
      const entry = state.clients?.[file]
      if (entry)
        try {
          result[file] = { ...entry, header: nativeHeader(file, entry.groups, input) }
        } catch {}
    }
  return result
}
export function joinStream(header, body) {
  const reader = body.getReader()
  return new ReadableStream({
    start(c) {
      c.enqueue(new TextEncoder().encode(header))
    },
    async pull(c) {
      const r = await reader.read()
      if (r.done) c.close()
      else c.enqueue(r.value)
    },
    cancel(reason) {
      return reader.cancel(reason)
    },
  })
}
