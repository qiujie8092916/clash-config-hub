import {renameRules} from './names.mjs'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {parse} from 'yaml'
import {phone,validate,check,render} from './render.mjs'
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r','')
const ini=read('rules.ini').split('\n').map(x=>x.trim())
for(const line of ini.filter(l=>l.startsWith('ruleset='))){
 const t=line.slice(line.indexOf(',')+1).replace(/,no-resolve$/,'')
 if(!t.startsWith('[]')){
  check(/^https:\/\/[^,\s]+$/.test(t))
  const u=new URL(t)
  check(!u.username&&!u.password&&!u.hash)
 }
}
const cfg=parse(read('.local/ng.yaml'))
const desktop=parse(read('templates/mihomo.yaml'))
for(const k of ['proxy-groups','rules','rule-providers']) desktop[k]=cfg[k]
for(const [key,p] of Object.entries(desktop['rule-providers']??{})){
 if(p.url.endsWith(',no-resolve')){
  p.url=p.url.slice(0,-11)
  desktop.rules=desktop.rules.map(r=>r.startsWith('RULE-SET,'+key+',')?r+',no-resolve':r)
 }
}
renameRules(desktop)
const groups=desktop['proxy-groups']
const specs=ini.filter(l=>l.startsWith('custom_proxy_group=')).map(l=>l.slice(19).split(String.fromCharCode(96)))
check(groups.length===specs.length)
for(const [i,g] of groups.entries()){
  const [name,type,...args]=specs[i]
  check(g.name===name&&g.type===type)
  const parts=type==='url-test'?args.slice(0,-2):args
  check(JSON.stringify(g.proxies??[])===JSON.stringify(parts.filter(x=>x.startsWith('[]')).map(x=>x.slice(2))))
  const filters=parts.filter(x=>!x.startsWith('[]'))
  check(filters.length<=1 && Boolean(g.use)===Boolean(filters.length))
  if(filters.length && filters[0]!=='.*')check(g.filter==='(?:'+filters[0]+')')
  if(type==='url-test'){
    const [seconds,,tolerance]=args.at(-1).split(',')
    check(g.url===args.at(-2) && g.interval===+seconds && g.tolerance===+tolerance)
  }
  if(g.use)g.use=['__dynamic__']
}
const base=read('templates/shadowrocket.conf')
const preferences=JSON.parse(read('templates/defaults.json'))
const defaults=Object.fromEntries(Object.entries(preferences).filter(([name,choice])=>groups.some(g=>g.name===name&&g.type==='select'&&g.proxies?.includes(choice))))
const mobile=phone(desktop,base,defaults)
const expected=ini.filter(l=>l.startsWith('ruleset=')).map(l=>{
  const [policy,...rest]=l.slice(8).split(','), target=rest.join(',')
  return (target.startsWith('[]')?target.slice(2):'RULE-SET,'+target.replace(/,no-resolve$/,''))+','+policy+(target.endsWith(',no-resolve')?',no-resolve':'')
})
check(mobile.split('[Rule]\n')[1].split('\n[')[0].trim()===expected.join('\n'))
const payload={schema:1,desktop,base,defaults,mobile}
const version=createHash('sha256').update(JSON.stringify(payload)).digest('hex')
const bundle={version,...payload}
validate(bundle)
check(!JSON.stringify(bundle).includes('stub.invalid'))
fs.mkdirSync('dist',{recursive:true})
const {providers}=JSON.parse(read('examples/providers.example.json'))
for(const n of [1,2,3]){
  const output=render(bundle,{providers:providers.slice(0,n).map(p=>({...p,enabled:true}))})
  fs.writeFileSync('dist/mihomo-'+n+'.yaml',output)
  if(n===2)fs.writeFileSync('dist/mihomo.yaml',output)
}
fs.writeFileSync('dist/shadowrocket.conf',mobile)
fs.writeFileSync('dist/bundle.json',JSON.stringify(bundle))
console.log({version,groups:groups.length,rules:expected.length,defaults:Object.keys(defaults).length})
