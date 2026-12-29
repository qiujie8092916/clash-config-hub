import assert from 'node:assert/strict'
import {renameRules} from '../scripts/names.mjs'
const urls=['https://a.invalid/x/Cloud.list','https://a.invalid/y/cloud.txt','https://b.invalid/X.list','https://a.invalid/x.list','https://a.invalid/x.list','https://a.invalid/Only.yaml?q=abc','https://a.invalid/CON.list']
const c={rules:urls.map((_,i)=>'RULE-SET,key'+i+',Group,no-resolve'),'rule-providers':Object.fromEntries(urls.map((url,i)=>['key'+i,{url,path:'./tmp/r.list'}]))}
renameRules(c)
assert.equal(new Set(Object.values(c['rule-providers']).map(v=>v.path.toLowerCase())).size,urls.length)
assert.equal(c.rules[5],'RULE-SET,Only,Group,no-resolve')
assert.deepEqual(c.rules.map(r=>c['rule-providers'][r.split(',')[1]].url),urls)
assert(c.rules.every(r=>r.endsWith(',Group,no-resolve')))
console.log('PASS filename collisions')
