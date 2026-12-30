import {attachRules,advanceNative,available,storeRules,joinStream,targets} from './scripts/native.mjs'
import revision from './revision.mjs'
import {snapshots,extra} from './scripts/snapshots.mjs'
import {hook} from './scripts/hook.mjs'
import {actions} from './scripts/actions.mjs'
import {control} from './scripts/jobs.mjs'
import {check,validate,render,sources} from './scripts/render.mjs'
import starter from './starter.json'
import {page} from './scripts/admin.mjs'
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
const reply=(status,body=null,type='text/plain',extra={})=>new Response(body,{status,headers:{...headers,'Content-Type':type+'; charset=utf-8',...extra}})
const hash=async str=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str)))
async function allowed(value,secret){
  return !!secret && secret.length>=32 && !!value && crypto.subtle.timingSafeEqual(await hash(value),await hash(secret))
}
async function verify(b){
  validate(b)
  const {version,...payload}=b
  const sum=Array.from(await hash(JSON.stringify(payload)),x=>x.toString(16).padStart(2,'0')).join('')
  check(sum===version)
}
async function templatesState(env){
  const stored=await env.CONFIG.get('templates.json')
  return stored?stored.json():{current:starter}
}
async function update(req,env,which,ui=false){
  const templates=which==='templates', bucket=env.CONFIG
  const key=templates?'templates.json':'providers.json'
  const prior=await bucket.get(key), state=prior?await prior.json():{}
  if(ui && (req.headers.get('If-Match')!==(prior?.httpEtag??'"empty"')))return reply(409)
  let current
  try{
    if(req.method==='POST')current=state.previous
    else{
      const text=await req.text()
      if(text.length>1000000)return reply(413)
      current=JSON.parse(text)
    }
    if(templates){await verify(current);await attachRules(bucket,current);advanceNative(state,current)}
    else {
      sources(current)
      if(ui){
        const template=(await templatesState(env)).current
        await verify(template)
        render(template,current)
      }
    }
  }catch{return reply(422)}
  if(JSON.stringify(state.current)===JSON.stringify(current))return reply(200,'unchanged')
  // A single conditional R2 write commits both client formats and the previous version.
  const saved=await bucket.put(key,JSON.stringify({current,previous:state.current,...(templates?{clients:state.clients,source:state.source}: {})}),{
    onlyIf:prior?{etagMatches:prior.etag}:{etagDoesNotMatch:'*'}
  })
  return saved?reply(200,'saved'):reply(409)
}
export default {
 async fetch(req,env){
  try{
    const u=new URL(req.url)
    if(u.pathname==='/version')return reply(200,revision);if(u.protocol!=='https:'||u.search)return reply(400)
    if(u.pathname==='/webhook')return await hook(req,env,starter)
    if(u.pathname==='/admin'||u.pathname==='/admin/'){
      if(req.method!=='GET')return reply(405)
      const nonce=crypto.randomUUID()
      return reply(200,page(nonce),'text/html',{
        'Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self' https://api.github.com; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        'X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow'
      })
    }
    if(u.pathname==='/admin/hub'||u.pathname.startsWith('/job/')){
      if(u.pathname==='/admin/hub'&&((req.method!=='GET'&&req.headers.get('Origin')!==u.origin)||!await allowed(req.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1],env.ADMIN_PASSWORD)))return reply(403)
      return await control(req,env,verify,starter,render)
    }
    if(u.pathname==='/admin/links'||u.pathname==='/admin/actions'||u.pathname==='/admin/exports'){
      if(req.headers.get('Origin')!==u.origin||!await allowed(req.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1],env.ADMIN_PASSWORD))return reply(403)
      if(u.pathname==='/admin/links'){
        if(req.method!=='POST')return reply(405)
        const tokens=(env.DOWNLOAD_TOKENS||'').split(',').filter(t=>/^[a-zA-Z0-9_-]{32,}$/.test(t))
        const x=await req.json().catch(()=>null)
        if(!x)return reply(400)
        const send=data=>Response.json(data,{headers})
        if(x.list===true){
          const obj=await env.CONFIG.get('exports.json')
          const snapshot=obj?await obj.json():{}
          const state=await templatesState(env)
          const input=await (await env.CONFIG.get('providers.json'))?.json()
          const live=available(state,input?.current)
          const matching=[snapshot.current,snapshot.previous].find(x=>x?.template===state.current.version)
          const ready=extra.filter(f=>live[f]||matching?.files?.[f])
          const result={count:tokens.length,files:['mihomo.yaml','shadowrocket.conf',...ready]}
          if(ready.length)result.versions=Object.fromEntries(ready.map(f=>[f,{dynamic:!!live[f],stale:(live[f]?.version||matching?.template)!==state.current.version}]))
          return send(result)
        }
        if(!Number.isInteger(x.index)||!tokens[x.index]||!['mihomo.yaml','shadowrocket.conf',...extra].includes(x.file))return reply(400)
        return send({url:u.origin+'/'+tokens[x.index]+'/'+x.file})
      }
      if(u.pathname==='/admin/actions')return req.method==='POST'?await actions(req,env):reply(405)
      return await snapshots(req,env.CONFIG,(await templatesState(env)).current.version,reply)
    }
    if(u.pathname==='/admin/data'){
      const origin=req.headers.get('Origin')
      if((origin && origin!==u.origin)||(!origin && req.method!=='GET'))return reply(403)
      if(!await allowed(req.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1],env.ADMIN_PASSWORD))return reply(403)
      if(req.method==='GET'){
        const obj=await env.CONFIG.get('providers.json')
        if(!obj)return reply(200,JSON.stringify({providers:[],previous:false,etag:'"empty"'}),'application/json')
        const state=await obj.json()
        return reply(200,JSON.stringify({providers:state.current.providers,previous:!!state.previous,etag:obj.httpEtag}),'application/json')
      }
      if(!['PUT','POST'].includes(req.method))return reply(405)
      return await update(req,env,'providers',true)
    }
    if(u.pathname==='/admin/native'&&req.method==='PUT'){
      if(!await allowed(req.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1],env.PUBLISH_TOKEN))return reply(403)
      return storeRules(req,env.CONFIG,reply)
    }
    const admin=u.pathname.match(/^\/admin\/(templates|providers)(\/rollback)?$/)
    if(admin){
      const token=req.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1]
      if(!await allowed(token,admin[1]==='templates'?env.PUBLISH_TOKEN:env.PROVIDER_TOKEN))return reply(403)
      if(req.method!==(admin[2]?'POST':'PUT'))return reply(405)
      return await update(req,env,admin[1])
    }
    const m=u.pathname.match(/^\/([a-zA-Z0-9_-]+)\/(mihomo\.yaml|shadowrocket\.conf|surge\.conf|loon\.conf|quantumult-x\.conf|sing-box\.json)$/)
    if(!m)return reply(404)
    if(!['HEAD','GET'].includes(req.method))return reply(405)
    const tokens=(env.DOWNLOAD_TOKENS??'').split(',')
    if(!(await Promise.all(tokens.map(t=>allowed(m[1],t)))).some(Boolean))return reply(403)
    const mobile=m[2]==='shadowrocket.conf'
    const state=await templatesState(env)
    if(targets.includes(m[2])){
      const input=await (await env.CONFIG.get('providers.json'))?.json()
      const live=available(state,input?.current)[m[2]]
      if(live){
        const blob=await env.CONFIG.get('rules/'+live.digest)
        if(!blob)return reply(503)
        return reply(200,req.method==='HEAD'?null:joinStream(live.header,blob.body),'text/plain',{'X-Template-Version':live.version})
      }
    }
    if(extra.includes(m[2])){
      const obj=await env.CONFIG.get('exports.json')
      if(!obj)return reply(404)
      const {current,previous}=await obj.json()
      const chosen=[current,previous].find(x=>x?.template===state.current.version)
      if(!chosen)return reply(409)
      if(!chosen.files[m[2]])return reply(404)
      return reply(200,req.method==='HEAD'?null:chosen.files[m[2]],m[2].endsWith('.json')?'application/json':'text/plain',{'X-Template-Version':chosen.template})
    }
    const input=mobile?null:(await (await env.CONFIG.get('providers.json')).json()).current
    for(const b of [state.current,state.previous]){
      if(!b)continue
      try{
        await verify(b)
        const text=mobile?b.mobile:render(b,input)
        return reply(200,req.method==='HEAD'?null:text,mobile?'text/plain':'text/yaml',{'X-Template-Version':b.version})
      }catch{}
    }
    return reply(503)
  }catch{return reply(503)}
 }
}
