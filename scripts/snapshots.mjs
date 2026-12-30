export const extra=['surge.conf','loon.conf','quantumult-x.conf','sing-box.json']
export async function snapshots(req,bucket,version,reply){
 if(req.method!=='PUT')return reply(405)
 if(Number(req.headers.get('Content-Length'))>16000000)return reply(413)
 const raw=await req.text()
 if(raw.length>16000000)return reply(413)
 try{
  const {template,files}=JSON.parse(raw)
  if(template!==version)return reply(409)
  if(!Object.keys(files).length)throw Error()
  for(const f of Object.keys(files)){
   if(!extra.includes(f))throw Error()
   const s=files[f]
   if(typeof s!=='string'||!s.trim()||s.includes('\0'))throw Error()
   if(f==='sing-box.json'){
    const box=JSON.parse(s)
    if(!box.outbounds?.length||!box.route?.final)throw Error()
   }else if(f==='quantumult-x.conf'?!s.includes('[server_local]')||!s.includes('[filter_local]'):!s.includes('[Proxy]')||!s.includes('[Rule]'))throw Error()
  }
  const key='exports.json'
  const old=await bucket.get(key)
  const previous=old?(await old.json()).current:undefined
  if(previous?.template===template)for(const [f,s] of Object.entries(previous.files))files[f]??=s
  const saved=await bucket.put(key,JSON.stringify({current:{template,files},previous}),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}})
  return reply(saved?200:409)
 }catch{return reply(422)}
}
