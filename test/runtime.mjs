import {parse,stringify} from 'yaml'
import fs from 'node:fs'
import http from 'node:http'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const dir='.local/runtime/'
const filename=dir+'config.yaml'
if(process.argv[2]==='serve'){
  fs.mkdirSync(dir+'ruleset',{recursive:true})
  const cfg=parse(fs.readFileSync('dist/mihomo-3.yaml','utf8'))
  cfg.tun.enable=false
  cfg.dns.enable=false
  cfg['external-controller']='127.0.0.1:19090'
  // Local HTTP proxy doubles: only the slowest endpoint returns the requested status.
  // Keep normal group checks away from public DNS in the offline namespace.
  for(const group of cfg['proxy-groups'])if(group.type==='url-test'){
    group.url='http://127.0.0.1:18888/check'
    group.lazy=true
  }
  const probe='http://probe.invalid/generate_204'
  const codes=[200,302,403,0,204]
  for(const [i,status] of codes.entries()){
    const port=18100+i
    http.createServer((req,res)=>{
      if(!status)return
      setTimeout(()=>{res.writeHead(status,status===302?{Location:'http://expired.invalid/'}:{});res.end()},status===204?120:1)
    }).on('connect',(_req,socket)=>{
      socket.on('error',()=>{})
      socket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      socket.once('data',()=>{
        if(!status)return
        const location=status===302?'Location: http://expired.invalid/\r\n':''
        setTimeout(()=>socket.end('HTTP/1.1 '+status+' Test\r\n'+location+'Content-Length: 0\r\nConnection: close\r\n\r\n'),status===204?120:1)
      })
    }).listen(port,'127.0.0.1')
    cfg['proxy-providers']['mock'+i]={
      type:'inline',payload:[{name:'status'+status,type:'http',server:'127.0.0.1',port}],
      'health-check':{enable:true,url:probe,'expected-status':'204',lazy:false,timeout:1000,interval:30}
    }
  }
  cfg['proxy-groups'].push({name:'verify204',type:'url-test',use:codes.map((_,i)=>'mock'+i),
    url:probe,'expected-status':'204',lazy:false,timeout:1000,interval:30,tolerance:50})
  for(const p of Object.values(cfg['rule-providers'])){
    fs.writeFileSync(dir+p.path,'DOMAIN,offline.invalid\n')
    p.url='http://127.0.0.1:18888/rules'
  }
  Object.values(cfg['proxy-providers']).filter(p=>p.type==='http').forEach((p,i)=>{
    p.url='http://127.0.0.1:18888/'+i
    p['health-check'].enable=false
  })
  const calls=[0,0,0]
  http.createServer((req,res)=>{
    if(req.url==='/stats')return res.end(JSON.stringify(calls))
    if(req.url==='/rules')return res.end('DOMAIN,offline.invalid\n')
    if(!/^\/[012]$/.test(req.url)){res.writeHead(404);return res.end()}
    const i=Number(req.url.slice(1))
    calls[i]++
    if(i===2 && calls[i]>1){res.writeHead(503);return res.end()}
    res.end(JSON.stringify({proxies:[{name:(calls[i]===1?'HK':'Japan')+'-'+i,type:'ss',server:'127.0.0.1',port:9000+i,cipher:'aes-128-gcm',password:'dummy'}]}))
  }).listen(18888,'127.0.0.1',()=>fs.writeFileSync(filename,stringify(cfg)))
}else{
  const url='http://127.0.0.1:19090'
  const groups=parse(fs.readFileSync(filename,'utf8'))['proxy-groups']
  const manual=groups.find(g=>g.use&&!g.filter&&!g.proxies?.length)?.name
  assert(manual,'Provide one unfiltered dynamic group for the mock refresh test')
  const stats=()=>fetch('http://127.0.0.1:18888/stats').then(r=>r.json())
  const list=()=>fetch(url+'/proxies').then(r=>r.json()).then(x=>x.proxies)
  for(let i=0;i<60;i++){
    try{if((await list())[manual].all.length===3)break}catch{}
    await wait(250)
  }
  assert.deepEqual(await stats(),[1,1,1])
  assert.equal((await list())[manual].all.length,3)
  for(const [i,name] of ['wd-proxies','wd-proxies-standby','third'].entries()){
    const res=await fetch(url+'/providers/proxies/'+name,{method:'PUT',signal:AbortSignal.timeout(20000)})
    await wait(350)
    const p=await list()
    console.log('runtime',name,res.status,await stats(),p[manual].all)
    assert.equal(res.ok,i<2)
    if(i<2)assert.deepEqual(await stats(),i===0?[2,1,1]:[2,2,1])
    if(i===2)assert.deepEqual((await stats()).slice(0,2),[2,2])
    assert(p[manual].all.includes('[Primary] Japan-0'))
    if(i>0)assert(p[manual].all.includes('[Backup] Japan-1'))
    assert(p[manual].all.includes('HK-2'))
  }
  console.log('PASS independent refresh, failed source retains nodes')
  const codes=[200,302,403,0,204]
  let states
  for(let i=0;i<50;i++){
    const {providers}=await fetch(url+'/providers/proxies').then(r=>r.json())
    states=codes.map((_,j)=>providers['mock'+j].proxies[0].extra?.['http://probe.invalid/generate_204'])
    if((await list()).verify204.now==='status204' && states.every(s=>s?.history?.length))break
    await wait(250)
  }
  assert.equal((await list()).verify204.now,'status204')
  assert.deepEqual(states.map(s=>s?.alive),[false,false,false,false,true])
  console.log('PASS 204 selected over 200, 302, 403 and timeout')
}
