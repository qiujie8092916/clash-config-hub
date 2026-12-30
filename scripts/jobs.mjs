import {attachRules,advanceNative,storeRules} from './native.mjs'
import {automation} from './actions.mjs'
import {createRemoteJWKSet,jwtVerify} from 'jose'
const issuer='https://token.actions.githubusercontent.com'
const jwks=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'))
const phases=['waiting','start','converting','validating','published']
const active=j=>j&&phases.slice(0,4).includes(j.phase)&&Date.now()-j.at<900000
const send=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}})
export async function control(req,env,verify,starter,render){
 const u=new URL(req.url),bucket=env.CONFIG,obj=await bucket.get('templates.json')
 const state=obj?await obj.json():{current:starter}
 const j=state.job
 const save=async()=>!!await bucket.put('templates.json',JSON.stringify(state),{onlyIf:obj?{etagMatches:obj.etag}:{etagDoesNotMatch:'*'}})
 if(u.pathname==='/admin/hub'){
  if(req.method==='GET')return send({automation:automation(env),nativeError:!!state.current.nativeError,job:j?{...j,phase:!active(j)&&phases.slice(0,4).includes(j.phase)?'timeout':j.phase}:null,version:state.current.version,previous:!!state.previous,source:state.source||env.RULES_URL,repository:env.RULES_REPO,upstream:env.HUB_UPSTREAM,upstreamBranch:env.HUB_BRANCH})
  if(req.method!=='POST')return send({},405)
  const x=await req.json()
  if(x.cancel&&active(j)&&x.cancel===j.task){j.phase='failed';return send({},await save()?200:409)}
  if(active(j))return send({},409)
  if(x.rollback){
    if(!state.previous)return send({},409)
    await verify(state.previous)
    await attachRules(bucket,state.previous)
    const providers=await bucket.get('providers.json')
    if(providers)render(state.previous,(await providers.json()).current)
    ;[state.previous,state.current]=[state.current,state.previous]
    ;[state.previousSource,state.source]=[state.source,state.previousSource]
    advanceNative(state,state.current)
    delete state.job
    return send({},await save()?200:409)
  }
  if(!/^[a-zA-Z0-9-]+\/[\w.-]+$/.test(x.repo)||!/^\d+$/.test(x.id)||!/^\w[\w.-]*$/.test(x.branch)||!/^[0-9a-f]{40}$/.test(x.sha))return send({},400)
  if(automation(env).repo&&x.repo!==automation(env).repo)return send({},403)
  const src=new URL(x.url)
  if(src.protocol!=='https:'||src.username||src.password||src.port||src.hash||src.search||!src.hostname.includes('.')||/^[\d.]+$/.test(src.hostname)||src.origin===u.origin)return send({},400)
  state.job={phase:'waiting',task:crypto.randomUUID(),at:Date.now(),repo:x.repo,id:String(x.id),branch:x.branch,sha:x.sha,url:src.href}
  return await save()?send(state.job):send({},409)
 }
 const [, ,task,phase]=u.pathname.split('/')
 if(req.method!=='POST'||!j||task!==j.task||!active(j))return send({},409)
 let a
 try{a=(await jwtVerify(req.headers.get('Authorization')?.slice(7),jwks,{issuer,audience:u.origin,algorithms:['RS256'],requiredClaims:['iat','exp','jti']})).payload}catch{return send({},401)}
 const ref='refs/heads/'+j.branch
 if(a.repository_id!==j.id||a.repository!==j.repo||a.sha!==j.sha||a.ref!==ref||a.actor!==j.repo.split('/')[0]||a.workflow_ref!==j.repo+'/.github/workflows/hub.yml@'+ref||a.event_name!=='workflow_dispatch'||(j.run&&j.run!==a.run_id))return send({},403)
 j.run=a.run_id
 if(phase==='native'&&j.phase==='validating')return storeRules(req,bucket,(status)=>send({},status))
 if(phase==='failed'){j.phase='failed';return send({},await save()?200:409)}
 if(phases[phases.indexOf(j.phase)+1]!== (phase==='publish'?'published':phase)||phase==='published')return send({},409)
 j.phase=phase
 try{
  if(phase==='start'){
   const r=await fetch(j.url,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'clash-config-hub'}})
   if(!r.ok)throw Error()
   const text=await r.text()
   if(text.length>500000||!/^\[custom\]\s*$/im.test(text)||!/^ruleset=/m.test(text))throw Error()
   return await save()?new Response(text,{headers:{'Cache-Control':'no-store'}}):send({},409)
  }
  if(phase==='publish'){
   const data=await req.text()
   if(data.length>1000000)throw Error()
   const b=JSON.parse(data)
   await verify(b)
   await attachRules(bucket,b)
   const providers=await bucket.get('providers.json')
   if(providers)render(b,(await providers.json()).current)
   if(state.current.version!==b.version){state.previous=state.current;state.previousSource=state.source;state.current=b}
   advanceNative(state,b)
   state.source=j.url;j.phase='published'
  }
 }catch{j.phase='failed';await save();return send({},422)}
 return send({},await save()?200:409)
}
