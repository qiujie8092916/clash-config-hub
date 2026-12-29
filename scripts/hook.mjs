const enc=new TextEncoder()
const reply=status=>new Response(null,{status})
async function api(path,pat,body){
 const r=await fetch('https://api.github.com/repos/'+path,{method:body?'POST':'GET',redirect:'manual',
  headers:{'User-Agent':'hub-hook',Authorization:'Bearer '+pat,'Content-Type':'application/json'},body:body&&JSON.stringify(body)})
 if(!r.ok)throw Error('GitHub '+r.status)
 return body?null:r.json()
}
export async function hook(req,env,starter){
 if(req.method!=='POST'||!(env.HOOK_SECRET?.length>=32&&env.HOOK_CONFIG&&env.ACTIONS_TOKEN))return reply(404)
 const sig=req.headers.get('X-Hub-Signature-256')
 if(!/^sha256=[a-f0-9]{64}$/.test(sig)||Number(req.headers.get('Content-Length'))>2000000)return reply(403)
 const bytes=await req.arrayBuffer()
 const key=await crypto.subtle.importKey('raw',enc.encode(env.HOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify'])
 if(!await crypto.subtle.verify('HMAC',key,Uint8Array.from(sig.slice(7).match(/../g),h=>parseInt(h,16)),bytes))return reply(403)
 const event=req.headers.get('X-GitHub-Event')
 if(event!=='push')return reply(204)
 if(bytes.byteLength>2000000)return reply(413)
 const p=JSON.parse(new TextDecoder().decode(bytes)),c=JSON.parse(env.HOOK_CONFIG)
 if(![c.repo,c.source].every(x=>/^[\w-]+\/[\w.-]+$/.test(x))||![c.branch,c.ref].every(x=>/^[\w.-]+$/.test(x))||!/^([\w.-]+\/)*[\w.-]+\.ini$/i.test(c.path)||c.path.includes('..'))return reply(400)
 if(p.repository?.full_name!==c.source||p.repository.private||p.ref!=='refs/heads/'+c.ref||p.deleted||!p.commits?.some(x=>[...x.added,...x.modified,...x.removed].includes(c.path)))return reply(204)
 const head=p.after
 if(!/^[a-f0-9]{40}$/.test(head))return reply(400)
 const bucket=env.CONFIG,obj=await bucket.get('templates.json'),s=obj?await obj.json():{current:starter}
 if(s.job?.push===head&&s.job.phase!=='failed'&&(s.job.phase==='published'||Date.now()-s.job.at<900000))return reply(204)
 if(s.job&&!s.job.push&& !['failed','published'].includes(s.job.phase)&&Date.now()-s.job.at<900000)return reply(409)
 const read=path=>api(path,env.ACTIONS_TOKEN)
 let target,revision,latest
 try{
  ;[target,revision,latest]=await Promise.all([read(c.repo),read(c.repo+'/commits/'+c.branch),read(c.source+'/commits/'+c.ref)])
 }catch(e){return new Response(e.message.match(/^GitHub \d+$/)?.[0]||'metadata unavailable',{status:502})}
 if(latest.sha!==head)return reply(204)
 const task=crypto.randomUUID()
 s.job={task,phase:'waiting',at:Date.now(),push:head,id:String(target.id),repo:c.repo,branch:c.branch,sha:revision.sha,url:'https://raw.githubusercontent.com/'+c.source+'/'+head+'/'+c.path}
 const write=cond=>bucket.put('templates.json',JSON.stringify(s),{onlyIf:cond})
 const saved=await write(obj?{etagMatches:obj.etag}:{etagDoesNotMatch:'*'})
 if(!saved)return reply(409)
 try{
  await api(c.repo+'/actions/workflows/hub.yml/dispatches',env.ACTIONS_TOKEN,{ref:c.branch,inputs:{operation:'build',task,worker:new URL(req.url).origin}})
  return reply(202)
 }catch{
  s.job.phase='failed'
  await write({etagMatches:saved.etag})
  return reply(502)
 }
}
