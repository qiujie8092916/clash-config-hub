import {stringify} from 'yaml'
export function check(ok) { if (!ok) throw Error('invalid configuration') }
const clean=s=>typeof s==='string' && s.length>0 && !/[\r\n\0]/.test(s)
export function sources(input) {
  const rows=input.providers, names=new Set(), paths=new Set()
  check(Array.isArray(rows) && rows.length>0)
  for(const p of rows){
    check(clean(p.name) && /^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$/.test(p.name) && p.name!=='constructor')
    const key=p.name.toLowerCase(), path=p.path??('./proxies/'+p.name+'.yaml')
    check(/^\.\/proxies\/[a-zA-Z0-9_-]+\.yaml$/.test(path) && !paths.has(path.toLowerCase()) && !names.has(key))
    names.add(key); paths.add(path.toLowerCase())
    check(clean(p.url) && /^https:\/\/[^/\s]+\/\S+$/.test(p.url))
    for(const field of ['surgeUrl','loonUrl'])if(p[field]!==undefined && p[field]!==''){
      const v=new URL(p[field])
      check(clean(p[field])&&/^https:\/\//.test(p[field])&&!/[\s,"\\#]/.test(p[field])&&!v.username&&!v.password)
      if(field==='surgeUrl')check(!/[",\\]/.test(p.prefix||''))
    }
    const u=new URL(p.url)
    check(!u.username && !u.password && !u.hash)
    check(p.enabled===undefined || typeof p.enabled==='boolean')
    check(p.interval===undefined || Number.isSafeInteger(p.interval) && p.interval>0)
    check(p.prefix===undefined || (typeof p.prefix==='string' && p.prefix.length<=64 && !/[\x00-\x1f\x7f]/.test(p.prefix)))
    check(p.userAgent===undefined || clean(p.userAgent))
  }
  const enabled=rows.filter(p=>p.enabled!==false)
  check(enabled.length)
  return enabled
}
// Apply only to the known 204 probe. Custom endpoints can require other status codes.
function configureProbe(probe){
  if(!probe || !/^https?:\/\/www\.gstatic\.com\/generate_204$/.test(probe.url))return
  probe.url='https://www.gstatic.com/generate_204'
  probe['expected-status']??='204'
  probe.timeout??=5000
  probe.lazy??=false
}
export function render(bundle,input){
  const cfg=structuredClone(bundle.desktop)
  const defaults=cfg.p
  check(defaults.type==='http')
  configureProbe(defaults['health-check'])
  cfg['proxy-providers']=Object.fromEntries(sources(input).map(p=>{
    const v=structuredClone(defaults)
    v.url=p.url; v.path=p.path??('./proxies/'+p.name+'.yaml')
    if(p.prefix)v.override={...v.override,'additional-prefix':p.prefix}
    if(p.interval)v.interval=p.interval
    if(p.userAgent)v.header={...v.header,'User-Agent':[p.userAgent]}
    return [p.name,v]
  }))
  for(const g of cfg['proxy-groups']){
    if(g.use)g.use=Object.keys(cfg['proxy-providers'])
    if(g.type==='url-test')configureProbe(g)
  }
  return stringify(cfg,{lineWidth:0})
}

export function phone(cfg,base,defaults,legacy=false){
  const names=new Set(cfg['proxy-groups'].map(g=>g.name))
  for(const name of Object.keys(defaults))check(names.has(name))
  const groups=cfg['proxy-groups'].map(g=>{
    const members=g.proxies??[], opts=[g.type,...members]
    check(['select','url-test'].includes(g.type) && !/[,=\r\n]/.test(g.name))
    if(g.type==='url-test') {
      check(g.url && g.interval && g.tolerance!==undefined)
      opts.push('url='+g.url,'interval='+g.interval,'tolerance='+g.tolerance)
    }
    if(g.use && !(legacy&&members.length)){
      const f=g.filter??'.*'
      opts.push('policy-regex-filter='+(f.startsWith('(?:') && f.endsWith(')') ? f.slice(3,-1):f))
    }else check(!g.filter)
    if(Object.hasOwn(defaults,g.name)){
      check(g.type==='select' && members.includes(defaults[g.name]))
      opts.push('policy-select-name='+defaults[g.name])
    }
    return g.name+' = '+opts.join(',')
  })
  const rules=cfg.rules.map(line=>{
    const [type,id,group]=line.split(',')
    if(type==='RULE-SET')return 'RULE-SET,'+cfg['rule-providers'][id].url+','+group+(line.endsWith(',no-resolve')?',no-resolve':'')
    if(type==='MATCH')return 'FINAL,'+id
    check(type==='GEOIP')
    return line
  })
  check(base.split('{{GROUPS}}').length===2 && base.split('{{RULES}}').length===2)
  return base.replace('{{GROUPS}}',()=>groups.join('\n')).replace('{{RULES}}',()=>rules.join('\n'))
}
export function validate(b){
  check(b.schema===1 && /^[a-f0-9]{64}$/.test(b.version))
  const c=b.desktop, groups=c['proxy-groups'], names=new Set(groups.map(g=>g.name))
  check(groups.length && names.size===groups.length && c.proxies.length===0 && !c['proxy-providers'])
  const valid=n=>names.has(n)||['DIRECT','REJECT'].includes(n)
  for(const g of groups)check(clean(g.name) && (g.use||g.proxies?.length) && (g.proxies??[]).every(valid))
  check(c.p?.type==='http' && groups.every(g=>!g.use || Array.isArray(g.use)))
  check(c.rules.length>1 && c.rules.at(-1).startsWith('MATCH,'))
  for(const r of c.rules){
    const x=r.split(',')
    check(valid(x.at(-1)==='no-resolve'?x.at(-2):x.at(-1)))
    if(x[0]==='RULE-SET')check(c['rule-providers'][x[1]].url.startsWith('https://'))
  }
  check(!b.mobile.includes('[Proxy]') && (b.mobile===phone(c,b.base,b.defaults)||b.mobile===phone(c,b.base,b.defaults,true)))
}
