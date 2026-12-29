import {code,css} from '../.local/admin.mjs'
export function page(nonce){
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="darkreader-lock"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Clash Config Hub · 配置管理</title><style nonce="${nonce}">${css}</style></head><body><div id="root"></div><script nonce="${nonce}">${code}</script></body></html>`
}
