export const panel=`<article><h2>规则与系统更新</h2><small id="liveVersion"></small>
<label>GitHub Actions 仓库（所有者/仓库）<input id="repo" placeholder="your-account/clash-config-hub"></label>
<label>GitHub Actions 令牌（仅当前页面使用）<input type="password" autocomplete="off" id="pat"></label>
<label>公开 INI 地址<input type="url" id="ini" list="catalog" placeholder="https://…/rules.ini"></label>
<datalist id="catalog">${['Online','Online_Mini','Online_NoAuto','Online_AdblockPlus'].map(s=>'<option value="https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/config/ACL4SSR_'+s+'.ini">').join('')}</datalist>
<div class="row"><button type="button" id="generate" class="primary">生成并发布</button><button type="button" id="restore">恢复上一版模板</button><button type="button" id="upgrade">检查更新</button></div>
<details><summary>实验性功能 · 发布四种客户端快照</summary>
<p>需使用本版本的 profiles.json。它可能包含节点密码，仅上传至自己的 Worker。更新规则或节点后需重新导出。</p>
<input type="file" id="profiles" accept=".json"><button type="button" id="pushProfiles">校验并上传</button></details>
<p id="progress" role="status"></p><a id="detail" target="_blank" rel="noreferrer"></a></article>`
export const logic=String.raw`
let poll,monitor
$('pushProfiles').onclick=async()=>{
 const file=$('profiles').files[0]
 if(!file||busy)return
 if(file.size>16000000)return tell('文件不能超过 16 MB',true)
 busy=true
 try{
  const r=await fetch('/admin/exports',{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:file,redirect:'error'})
  tell(r.ok?'四种客户端快照已发布':r.status===409?'模板版本已变，请重新导出':'上传失败，旧版本保留',!r.ok)
 }catch{tell('请求未确认，请核对下载结果',true)}finally{busy=false;$('profiles').value=''}
}
function stopHub(){$('profiles').value='';clearTimeout(poll);clearTimeout(monitor);$('pat').value=$('ini').value=$('repo').value=$('progress').textContent=$('detail').textContent='';$('detail').removeAttribute('href')}
async function hub(input){
 const r=await fetch('/admin/hub',{method:input?'POST':'GET',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:input?JSON.stringify(input):undefined})
 if(!r.ok)throw Error(r.status===409?'有任务正在执行或版本已变化，请刷新':'请检查登录、仓库、分支和公开 HTTPS 地址')
 return r.json()
}
function link(path,label){$('detail').href='https://github.com/'+path;$('detail').textContent=label}
async function statusHub(init=false){
 clearTimeout(poll)
 const session=gen,{job:j,version,previous,source,repository}=await hub()
 if(gen!==session)return
 if(init){
  const live=await (await fetch('/version',{cache:'no-store'})).text()
  if(session!==gen)return
  $('liveVersion').textContent='当前部署 '+live.slice(0,10)
  $('repo').value=repository||j?.repo||'';$('repo').readOnly=!!repository;$('upgrade').hidden=!!repository;$('ini').value=j?.url||source||$('ini').list.options[0].value}
 const stages={waiting:'等待 GitHub 接单',start:'下载 INI 和转换器',converting:'转换中',validating:'校验配置',published:'已发布',timeout:'超时，保留旧版',failed:'生成失败，保留旧版'}
 const running=j&&['waiting','start','converting','validating'].includes(j.phase)
 $('restore').disabled=!previous||!!running
 $('generate').disabled=!!running
 $('progress').textContent=(j?stages[j.phase]:'初始模板')+' · 生效版本 '+version.slice(0,10)+(running?' · '+Math.max(0,Math.floor((Date.now()-j.at)/1000))+' 秒':'')
 if(j?.run)link(j.repo+'/actions/runs/'+j.run,'查看运行记录')
 if(running)poll=setTimeout(()=>statusHub().catch(errHub),3000)
}
function errHub(e){tell(e.message,true)}
async function git(path,body){
 const repo=$('repo').value.trim()
 if(!/^[\w-]+\/[\w.-]+$/.test(repo)||!$('pat').value.trim())throw Error('请填写仓库 和限此仓库的 Actions 令牌')
 const r=await fetch('https://api.github.com/repos/'+repo+path,{method:body?'POST':'GET',redirect:'error',cache:'no-store',headers:{Authorization:'Bearer '+$('pat').value.trim(),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
 if(!r.ok)throw Error('GitHub '+r.status+'，请检查 Actions 授权、启用状态和默认分支')
 return r.status===204?null:r.json()
}
let review
async function operate(sync){
 const session=gen,repo=await git(''),branch=repo.default_branch
 if(sync&&!repo.fork)throw Error('请选择自己的 Fork')
 const sha=(await git('/commits/'+encodeURIComponent(branch))).sha
 let task
 if(sync){
 const parent=repo.parent.full_name
 const res=await fetch('https://api.github.com/repos/'+parent+'/commits/'+encodeURIComponent(branch),{cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+$('pat').value.trim()}})
 if(!res.ok)throw Error('无法读取同名上游分支')
 task=(await res.json()).sha
 if(sha===task){
 const live=await (await fetch('/version',{cache:'no-store'})).text()
 return tell(live===task?'代码与部署均为最新':'代码已同步，部署尚未确认。可在 Actions 重新运行 setup。')
 }
 const cmp=await git('/compare/'+sha+'...'+task)
 link(repo.full_name,'前往 GitHub 检查 Sync fork')
 if(cmp.status!=='ahead'||cmp.files.length>=300||cmp.files.some(x=>[x.filename,x.previous_filename].some(n=>n?.startsWith('.github/workflows/'))))return tell('有分支差异或工作流更新，请在 GitHub 核对并同步。不会强制覆盖。',true)
 const key=[session,repo.full_name,branch,sha,task].join('/')
 if(review?.key!==key||review.expires<Date.now()){
   review={key,expires:Date.now()+60000}
   link(parent+'/compare/'+sha+'...'+task,'查看上游变更')
   return tell('核对 '+task.slice(0,10)+' 后，60 秒内再按一次「检查更新」确认同步并部署。')
 }
 review=null
 }else{
 task=(await hub({repo:repo.full_name,branch,sha,id:String(repo.id),url:$('ini').value.trim()})).task
 }
 if(session!==gen||repo.full_name!==$('repo').value.trim())return
 try{await git('/actions/workflows/hub.yml/dispatches',{ref:branch,inputs:{task,worker:location.origin,operation:sync?'sync':'build'}})}
 catch(e){if(!sync)await hub({cancel:task});throw e}
 if(!sync){tell('');return statusHub()}
 tell('同步中，等待 GitHub 更新分支')
 link(repo.full_name+'/actions','查看同步任务')
 let count=0
 async function watch(){
 if(session!==gen)return
 if((await git('/commits/'+encodeURIComponent(branch))).sha===task){
 const live=await (await fetch('/version',{cache:'no-store'})).text()
 if(live===task)return tell('代码已同步，部署已生效 '+task.slice(0,10))
 tell('代码已同步，等待 Cloudflare 部署')
 }
 if(++count>=96)return tell('尚未确认同步，请查看运行记录。',true)
 monitor=setTimeout(()=>watch().catch(errHub),5000)
 }
 await watch()
}
for(const [button,sync] of [['generate',false],['upgrade',true]])$(button).onclick=async()=>{if(busy)return;busy=true;tell(sync?'正在检查更新…':'请求 GitHub…');try{await operate(sync)}catch(e){errHub(e)}finally{busy=false}}
$('restore').onclick=async()=>{if(confirm('恢复上一版模板？'))try{await hub({rollback:true});await statusHub(true)}catch(e){errHub(e)}}
`
