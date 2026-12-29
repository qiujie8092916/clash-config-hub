import { createHash } from 'node:crypto'
import { check } from './render.mjs'

const normalized = s => s.normalize('NFC').toLowerCase()
function label(value) {
  const text = value.normalize('NFC').replace(/[^\p{L}\p{N}_.-]+/gu,'-')
    .replace(/^[.\-]+|[.\-]+$/g,'').slice(0,60)
  return text || 'Rules'
}
function counts(items) {
  const map = new Map()
  for (const item of items) {
    const key = normalized(item)
    map.set(key,(map.get(key)??0)+1)
  }
  return key => map.get(normalized(key))
}

export function renameRules(cfg) {
  const entries = Object.entries(cfg['rule-providers']).map(([old,p])=>{
    const url = new URL(p.url)
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)
    const base = label((parts.at(-1)??'Rules').replace(/\.[a-z0-9]+$/i,''))
    const source = label(url.hostname==='raw.githubusercontent.com' && parts.length>2 ? parts[0] : url.hostname)
    return {old,p,base,source}
  })
  const sameBase = counts(entries.map(e=>e.base))
  for (const e of entries) {
    e.name = sameBase(e.base)>1 ? e.source+'-'+e.base : e.base
  }
  const sameName = counts(entries.map(e=>e.name))
  const mapped = new Map(), used = new Set()
  const providers = entries.map(({old,p,name})=>{
    if(sameName(name)>1)name+='-'+createHash('sha256').update(p.url).digest('hex').slice(0,10)
    if(/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name))name='Rule-'+name
    const root=name
    for(let i=2;used.has(normalized(name));i++)name=root+'-'+i
    used.add(normalized(name))
    mapped.set(old,name)
    const suffix=p.path?.match(/\.[a-z0-9]+$/i)?.[0]??'.list'
    return [name,{...p,path:'./ruleset/'+name+suffix}]
  })
  cfg.rules=cfg.rules.map(line=>{
    if(!line.startsWith('RULE-SET,'))return line
    const parts=line.split(',')
    check(mapped.has(parts[1]))
    parts[1]=mapped.get(parts[1])
    return parts.join(',')
  })
  cfg['rule-providers']=Object.fromEntries(providers)
}
