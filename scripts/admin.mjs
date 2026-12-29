import {panel,logic} from './panel.mjs'
export function page(nonce){return String.raw`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>配置管理 · Clash Config Hub</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;background:#f4f6f8;color:#15283b;font:15px/1.6 system-ui,sans-serif}
main{max-width:810px;margin:auto;padding:5vh 16px}small{letter-spacing:.14em;font-weight:bold;color:#087568}
h1{font-size:26px;margin:5px 0}p,summary{color:#526478}button,summary{cursor:pointer}
form,article{background:white;border:1px solid #dae2e8;border-radius:15px;padding:20px;margin:16px 0}
#login{max-width:420px;margin:10vh auto}input,button{border:1px solid #cbd5df;border-radius:9px;background:white;color:inherit;font:inherit;padding:9px 12px}
input:not([type=checkbox]){width:100%;min-width:0;display:block;margin:4px 0 12px}input[type=checkbox]{accent-color:#087568}
.row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.grow{flex:1;min-width:150px}.danger{color:#ad2929}
.primary{background:#07685f;border-color:#07685f;color:white;font-weight:600}
button:disabled{opacity:.45;cursor:default}button:hover:enabled{box-shadow:0 0 0 2px #94bcb5}
footer{position:sticky;bottom:0;background:#f4f6f8;padding:8px 0 15px}#notice{white-space:pre-line;font-weight:600;margin:6px 0}
details{margin-top:5px}summary{margin-bottom:10px}#edit{padding:0;border:0;background:none}
</style>
<main><small>MIHOMO / PRIVATE</small><h1>供应商管理</h1>
<form id="login"><label>管理员密码<input id="password" type="password" autocomplete="current-password" required></label>
<button class="primary">登录</button> <span>闲置 15 分钟自动退出</span></form>
<form id="edit" hidden autocomplete="off">
<div class="row"><strong class="grow" id="count"></strong><button type="button" id="reload">重新加载</button><button type="button" id="logout">退出</button></div>
${panel}<p>仅影响桌面端配置。保存时校验格式，不连接供应商。客户端更新远程配置后生效。</p>
<section id="rows"></section><button type="button" id="add">＋ 添加供应商</button>
</form>
<footer><div id="notice" role="status"></div><div id="actions" hidden><div class="row"><button form="edit" class="primary" id="save">保存并发布</button><button id="undo">恢复上一版本</button></div></div></footer>
<template id="card"><article>
<div class="row"><strong class="grow"></strong><label><input type="checkbox" name="enabled"> 启用</label><button type="button" class="danger">删除</button></div>
<div class="row"><label class="grow">唯一标识<input name="name" required maxlength="63" placeholder="provider-third"></label><label class="grow">节点前缀<input name="prefix" maxlength="64" placeholder="[Third] "></label></div>
<label>订阅地址</label><div class="row"><div class="grow"><input aria-label="订阅地址" type="password" name="url" required autocomplete="off" spellcheck="false" placeholder="粘贴完整 HTTPS 订阅地址"></div><button type="button" class="show">显示</button></div>
<details><summary>高级设置 · 留空使用默认值</summary>
<label>缓存路径<input name="path" placeholder="./proxies/标识.yaml"></label>
<label>更新间隔（秒）<input name="interval" type="number" min="1" placeholder="7200"></label>
<label>User-Agent<input name="userAgent"></label></details>
</article></template></main>
<script nonce="${nonce}">
'use strict'
const $=id=>document.getElementById(id), rows=$('rows'), form=$('edit')
let token='',etag='',dirty=false,timer,busy=false,gen=0
function tell(text,error=false){$('notice').textContent=text;$('notice').className=error?'danger':''}
function reset(){clearTimeout(timer);if(token)timer=setTimeout(()=>exit('已自动退出，请重新登录。'),900000)}
function exit(msg=''){stopHub();gen++;token=etag='';dirty=false;reset();rows.replaceChildren();$('password').value='';form.hidden=$('actions').hidden=true;$('login').hidden=false;tell(msg)}
function count(){ $('count').textContent='已启用 '+rows.querySelectorAll(':checked').length+' / '+rows.children.length+' 个来源'}
function mark(){dirty=true;tell('有未保存的更改');count()}
function card(p){
 const a=$('card').content.firstElementChild.cloneNode(true)
 for(const x of a.querySelectorAll('input'))if(x.name==='enabled')x.checked=p.enabled!==false;else x.value=p[x.name]??''
 const title=()=>a.querySelector('strong').textContent=a.querySelector('[name=name]').value||'新增供应商'
 title();a.oninput=title
 a.querySelector('.danger').onclick=()=>{if(confirm('删除该来源？保存后才会生效。')){a.remove();mark()}}
 a.querySelector('.show').onclick=e=>{const x=a.querySelector('[name=url]');x.type=x.type==='password'?'text':'password';e.target.textContent=x.type==='password'?'显示':'隐藏'}
 rows.append(a);return a
}
function collect(){
 const providers=[],names=new Set(),paths=new Set()
 for(const a of rows.children){
  const p={}
  for(const x of a.querySelectorAll('input')){
   if(x.name==='enabled')p.enabled=x.checked
   else if(x.value)p[x.name]=x.name==='prefix'?x.value:x.name==='interval'?Number(x.value):x.value.trim()
  }
  if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/.test(p.name||'')||p.name==='constructor')throw Error('标识须以字母或数字开头，仅可使用英文、数字、短横线及下划线。')
  const key=p.name.toLowerCase(),path=p.path||'./proxies/'+p.name+'.yaml'
  if(names.has(key)||paths.has(path.toLowerCase()))throw Error('标识或缓存路径重复，请检查 '+p.name)
  if(!/^\.\/proxies\/[a-zA-Z0-9_-]+\.yaml$/.test(path))throw Error('缓存路径应为 ./proxies/名称.yaml')
  names.add(key);paths.add(path.toLowerCase())
  let u;try{u=new URL(p.url)}catch{}
  if(!u||!/^https:\/\/[^/\s]+\/\S+$/.test(p.url)||u.username||u.password||u.hash)throw Error(p.name+' 的订阅地址无效，请粘贴完整 HTTPS 地址。')
  providers.push(p)
 }
 if(!providers.some(p=>p.enabled))throw Error('请至少启用一个供应商。')
 return {providers}
}
async function api(method,data){
 const r=await fetch('/admin/data',{method,redirect:'error',cache:'no-store',headers:{Authorization:'Bearer '+token,...(method==='GET'?{}:{'If-Match':etag,'Content-Type':'application/json'})},body:data?JSON.stringify(data):undefined})
 if(!r.ok)throw Error(({403:'管理员密码错误或已失效。',409:'版本冲突，请重新加载后再编辑。',422:'校验失败，未写入。请检查配置或上一版本。',413:'配置过大。'})[r.status]||'请求异常，请重新加载核对。')
 return method==='GET'?r.json():r.text()
}
async function run(method='GET'){
 if(busy)return
 const session=gen
 let data
 try{if(method==='PUT')data=collect()}catch(e){tell(e.message,true);return}
 busy=true;form.inert=true;$('actions').inert=true;reset();tell('处理中…')
 try{
  const result=method==='GET'?'':await api(method,data)
  if(gen!==session)return
  const state=await api('GET')
  if(gen!==session)return
  if(form.hidden)statusHub(true).catch(errHub);etag=state.etag;rows.replaceChildren();state.providers.forEach(card);count();dirty=false
  $('login').hidden=true;form.hidden=$('actions').hidden=false;$('undo').disabled=!state.previous
  tell(!result?'':result==='unchanged'?'配置未变更。':method==='POST'?'已恢复上一版本。':'已保存并发布，请在客户端更新配置。')
 }catch(e){if(gen===session){if(form.hidden){token='';reset()}tell(e instanceof TypeError?'网络异常，请重新加载确认保存状态。':e.message,true)}}
 finally{busy=false;form.inert=false;$('actions').inert=false}
}
$('login').onsubmit=e=>{e.preventDefault();if(busy)return;token=$('password').value.trim();$('password').value='';run()}
form.oninput=e=>{if(rows.contains(e.target))mark()};form.onsubmit=e=>{e.preventDefault();run('PUT')}
$('add').onclick=()=>{card({}).querySelector('[name=name]').focus();mark()}
$('reload').onclick=()=>{if(!dirty||confirm('放弃未保存的更改？'))run()}
$('logout').onclick=()=>{if(!dirty||confirm('放弃未保存的更改并退出？'))exit()}
$('undo').onclick=()=>{if(confirm('恢复上一版供应商配置并立即发布？未保存的修改将丢失。'))run('POST')}
for(const event of ['pointerdown','keydown','input'])document.addEventListener(event,reset)
window.addEventListener('pagehide',()=>exit())
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
${logic}
</script></html>`}
