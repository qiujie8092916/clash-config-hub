import {readFileSync} from 'node:fs'
const {CLOUDFLARE_ACCOUNT_ID:id,CLOUDFLARE_API_TOKEN:token}=process.env
if(!/^[a-f0-9]{32}$/.test(id)||!token)throw Error('Missing account or token')
const config=readFileSync('wrangler.toml','utf8')
const get=k=>config.match(new RegExp('^'+k+' = "([a-z0-9-]+)"$','m'))[1]
const api='https://api.cloudflare.com/client/v4/accounts/'+id+'/workers/scripts/'+get('name')
async function call(path,method,body,json=false){
 const res=await fetch(api+path,{method,body,redirect:'error',headers:{Authorization:'Bearer '+token,...(json?{'Content-Type':'application/json'}:{})}})
 const result=await res.json()
 if(!res.ok||!result.success)throw Error(method+' '+path+' '+res.status+' '+JSON.stringify(result.errors))
}
const form=new FormData()
form.append('metadata',JSON.stringify({
 main_module:'worker.mjs',compatibility_date:get('compatibility_date'),
 bindings:[{name:'CONFIG',type:'r2_bucket',bucket_name:get('bucket_name')}],
 keep_bindings:['secret_text','plain_text'],observability:{enabled:false}
}))
form.append('worker.mjs',new Blob([readFileSync('.local/worker.mjs')],{type:'application/javascript+module'}),'worker.mjs')
await call('','PUT',form)
await call('/subdomain','POST',JSON.stringify({enabled:true,previews_enabled:false}),true)
