// Private offline export. No network in the converter, no node data in Actions.
import fs from 'node:fs'
import {parse} from 'yaml'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {check,validate} from './render.mjs'
const read=f=>fs.readFileSync(f,'utf8')
const bundle=JSON.parse(read('dist/bundle.json'))
validate(bundle)
const c=bundle.desktop
const dir='.local/export'
fs.mkdirSync(dir,{recursive:true,mode:0o700})
const lists=JSON.parse(read('.local/lists.json'))
const nodes=parse(read('.local/nodes.yaml')).proxies
const names=nodes.map(x=>x.name)
const groups=c['proxy-groups']
check(names.length&&new Set([...names,...groups.map(g=>g.name)]).size===names.length+groups.length)
for(const n of names)check(n&&!/[\r\n,=]/.test(n)&&!['direct','reject','block'].includes(n.toLowerCase()))
const lines=['[custom]']
for(const rule of c.rules){
 const [type,id,policy,flag]=rule.split(',')
 if(type!=='RULE-SET'){
  check(type==='MATCH'||type==='GEOIP')
  lines.push(type==='MATCH'?'ruleset='+id+',[]FINAL':'ruleset='+policy+',[]GEOIP,'+id)
  continue
 }
 const rows=lists[c['rule-providers'][id].url]
 check(Array.isArray(rows)&&rows.length)
 for(let row of rows){
  check(/^(DOMAIN|DOMAIN-SUFFIX|DOMAIN-KEYWORD|IP-CIDR|IP-CIDR6),[^,\s]+(,no-resolve)?$/.test(row))
  if(flag==='no-resolve'&&row.startsWith('IP-')&&!row.endsWith(',no-resolve'))row+=',no-resolve'
  lines.push('ruleset='+policy+',[]'+row)
 }
}
const count=lines.length-1
const sep=String.fromCharCode(96)
for(const g of groups){
 const a=[g.name,g.type,...(g.proxies??[]).map(x=>'[]'+x)]
 if(g.use)a.push('.*')
 if(g.type==='url-test')a.push(g.url,g.interval+',,'+g.tolerance)
 check(a.every(x=>!/[\r\n\x60]/.test(x)))
 lines.push('custom_proxy_group='+a.join(sep))
}
fs.writeFileSync('.local/export.ini',lines.join('\n')+'\n')
check(createHash('sha256').update(fs.readFileSync('.local/subconverter-ng')).digest('hex')==='59ab012b6606f594dfbbea73a369b3030fb9a2dc5f01c8a908460f2012631d22')
const files={}
for(const [target,file] of Object.entries({surge:'surge.conf',loon:'loon.conf',quanx:'quantumult-x.conf',singbox:'sing-box.json'})){
 if(process.argv[2]&&target!==process.argv[2])continue
 const mount=path=>process.cwd()+'/.local/'+path+':/'+path+':ro'
 let out=execFileSync('docker',['run','--rm','--network','none','--cap-drop','ALL','--read-only','--security-opt=no-new-privileges','--memory','512m',
 ...['subconverter-ng','nodes.yaml','export.ini'].flatMap(p=>['-v',mount(p)]),'alpine:3.22','/subconverter-ng','convert','-target',target,'-config','/export.ini','-url','/nodes.yaml','-add-emoji=false'],{encoding:'utf8',maxBuffer:64*1024*1024,timeout:90000,stdio:['ignore','pipe','ignore']})
 const box=target==='singbox'?JSON.parse(out):null
 const quan=target==='quanx'
 const native=x=>box||quan?({DIRECT:'direct',REJECT:'reject'}[x]||x):x
 const rules=box?box.route.rules.filter(x=>x.action!=='hijack-dns'):out.split(quan?'[filter_local]':'[Rule]')[1].trim().split('\n')
 check(rules.length===count-(box?1:0))
 const members=[]
 for(const g of groups){
  const expr=g.filter||'.*'
  const re=new RegExp(expr.replace(/^(\(\?:)?\(\?i\)/,'$1'),expr.includes('(?i)')?'iu':'u')
  const selected=g.use?names.filter(n=>re.test(n)):[]
  const opts=[...(g.proxies||[]).map(native),...selected]
  check(opts.length)
  if(box){
   const group=box.outbounds.find(x=>x.tag===g.name)
   const choices=opts.filter(x=>x!=='reject')
   if(!choices.length){
    for(const rule of rules)if(rule.outbound===g.name){delete rule.outbound;rule.action='reject'}
    box.outbounds=box.outbounds.filter(x=>x.tag!==g.name)
    continue
   }
   check(group)
   group.outbounds=choices
   if('default' in group)group.default=choices[0]
  }else if(quan){
   members.push((g.type==='select'?'static':'url-latency-benchmark')+'='+[g.name,...opts,...(g.type==='select'?[]:['check-interval='+g.interval])].join(', '))
  }else{
   if(g.type==='url-test')opts.push('url='+g.url,'interval='+g.interval,'tolerance='+g.tolerance)
   members.push(g.name+' = '+[g.type,...opts].join(', '))
  }
 }
 if(box){
  for(const g of box.outbounds)if(g.outbounds)check(g.outbounds.every(n=>box.outbounds.some(o=>o.tag===n)))
  for(const name of names)check(box.outbounds.some(n=>n.tag===name))
  check(box.route.final===native(c.rules.at(-1).split(',')[1]))
  out=JSON.stringify(box,null,2)
 }else{
  const start=quan?'[policy]':'[Proxy Group]',end=quan?'[filter_local]':'[Rule]'
  check(out.includes(start)&&out.includes(end))
  for(const name of names)check(out.split(start)[0].split('\n').some(s=>quan?s.endsWith('tag='+name):s.startsWith(name+' = ')))
  out=out.split(start)[0]+start+'\n'+members.join('\n')+'\n\n'+end+out.split(end)[1]
 }
 files[file]=out
 fs.writeFileSync(dir+'/'+file+'.upload.json',JSON.stringify({template:bundle.version,files:{[file]:out}}),{mode:0o600})
}
for(const [file,text] of Object.entries(files))fs.writeFileSync(dir+'/'+file,text,{mode:0o600})
check(Object.keys(files).length)
console.log({nodes:names.length,groups:groups.length,rules:count,files:Object.keys(files)})
