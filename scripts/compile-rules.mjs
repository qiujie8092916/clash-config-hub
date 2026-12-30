import fs from 'node:fs'
import { isIP } from 'node:net'
import { createHash } from 'node:crypto'
import { check } from './render.mjs'
import { pathToFileURL } from 'node:url'
export async function compile(desktop, read, allowedEmpty = []) {
  const rows = [],
    cache = new Map()
  let empty = 0
  const started = Date.now()
  for (const line of desktop.rules) {
    const [kind, key, policy, flag] = line.split(',')
    if (kind === 'MATCH') {
      rows.push('FINAL,' + key)
      continue
    }
    if (kind === 'GEOIP') {
      rows.push(line)
      continue
    }
    check(kind === 'RULE-SET')
    const url = desktop['rule-providers'][key].url
    check(Date.now() - started < 200000)
    if (!cache.has(url)) cache.set(url, await read(url))
    const list = cache
      .get(url)
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s && !/^(#|;|\/\/)/.test(s))
    if (!list.length) {
      if (!allowedEmpty.includes(url)) {
        console.warn('Empty rule list:', key)
        throw Error('empty list')
      }
      empty++
      continue
    }
    for (const rule of list) {
      let [type, value, modifier, ...rest] = rule.split(',')
      check(
        /^(DOMAIN|DOMAIN-SUFFIX|DOMAIN-KEYWORD|IP-CIDR|IP-CIDR6|PROCESS-NAME|IP-ASN|DST-PORT|URL-REGEX)$/.test(
          type,
        ),
      )
      check(
        value?.trim() &&
          !/[\r\n\0]/.test(value) &&
          rest.length === 0 &&
          (!modifier || modifier === 'no-resolve'),
      )
      if (type === 'DST-PORT') check(/^\d+$/.test(value) && +value > 0 && +value <= 65535)
      if (type === 'IP-ASN') check(/^\d+$/.test(value))
      if (type === 'IP-CIDR' || type === 'IP-CIDR6') {
        const [ip, bits, ...extra] = value.split('/')
        if (type === 'IP-CIDR' && isIP(ip) === 6) type = 'IP-CIDR6'
        const v = type === 'IP-CIDR' ? 4 : 6
        check(isIP(ip) === v && !extra.length && /^\d+$/.test(bits) && +bits <= (v === 4 ? 32 : 128))
      }
      const noResolve = modifier || (flag === 'no-resolve' && type.startsWith('IP-'))
      rows.push(
        [
          type === 'DST-PORT' ? 'DEST-PORT' : type,
          value,
          policy,
          ...(noResolve ? ['no-resolve'] : []),
        ].join(','),
      )
      check(rows.length <= 500000)
    }
  }
  check(rows.at(-1).startsWith('FINAL,'))
  const text = rows.join('\n') + '\n'
  check(Buffer.byteLength(text) <= 32000000)
  return {
    text,
    meta: { count: rows.length, empty, digest: createHash('sha256').update(text).digest('hex') },
  }
}
async function download(url) {
  const u = new URL(url)
  check(u.protocol === 'https:' && !u.port && !u.username && !u.password && !u.search && !u.hash)
  check(['raw.githubusercontent.com', 'ruleset.skk.moe', 'ivelly.com'].includes(u.hostname))
  for (let i = 0; i < 3; i++)
    try {
      const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12000) })
      check(r.status === 200)
      let n = 0
      const parts = []
      for await (const part of r.body) {
        n += part.length
        check(n <= 8000000)
        parts.push(part)
      }
      return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts))
    } catch {
      if (i === 2) throw Error('rule download failed')
    }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const b = JSON.parse(fs.readFileSync('dist/bundle.json', 'utf8'))
  delete b.version
  delete b.native
  delete b.nativeError
  fs.rmSync('dist/native.rules', { force: true })
  try {
    if (process.argv.includes('--retain')) throw Error()
    const { text, meta } = await compile(
      b.desktop,
      download,
      fs
        .readFileSync('rules.ini', 'utf8')
        .split(/\r?\n/)
        .filter((s) => s.startsWith('; hub-allow-empty='))
        .map((s) => s.split('=')[1].trim()),
    )
    fs.writeFileSync('dist/native.rules', text)
    b.native = meta
    console.log('Native rules verified', meta)
  } catch {
    console.warn(
      '::warning::Native profiles retained. A public rule list was empty, unavailable or unsupported.',
    )
    b.nativeError = true
  }
  const version = createHash('sha256').update(JSON.stringify(b)).digest('hex')
  fs.writeFileSync('dist/bundle.json', JSON.stringify({ version, ...b }))
}
