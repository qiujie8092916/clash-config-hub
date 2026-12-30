# Clash Config Hub · Fork 版

[English](README.md) · [安全说明](SECURITY.md)

每个用户只维护自己的 Fork。GitHub Actions 负责转换公开 INI，Cloudflare Worker 管理订阅和发布，私有 R2 保存个人配置及上一版模板。真实供应商地址只由用户自己的 Worker 和客户端使用。

## 管理后台

刷新页面可恢复登录，但不会保留未发布的编辑。后台使用安全的 HttpOnly 会话 Cookie，闲置 15 分钟后自动退出。在共用设备上请主动退出。升级 Worker 或更新远程规则列表后，请到「分流规则」点击「生成并发布」以更新配置。

后台采用 shadcn/ui。供应商页面可集中编辑、启停和删除，点击「保存并发布」后才生效。分流规则页面可手动生成模板和恢复上一版。系统升级页面先检查提交差异，确认后再部署。实验室用于导入四种客户端快照。管理员在「订阅地址」中选择文件并复制私有链接。查看后 30 秒自动隐藏。请像保护密码一样保护这些链接。

日常保存供应商不触发 GitHub Actions。授权设置页面可测试连接并查看到期提醒。Cloudflare 部署密钥只放在 GitHub Actions Secret。

本地开发先运行 npm ci --ignore-scripts 和 npm run build。npm run bundle 将前端和 Worker 打包到一起，版本号取当前 Git 提交。组件许可见 ui/LICENSE.md。

## 首次接入

**[Fork 项目](https://github.com/qiujie8092916/clash-config-hub/fork)** → **运行一次 setup** → **打开 /admin**。个人 GitHub 账号即可，不需要本地 Docker。

1. Fork 时取消“只复制默认分支”。在自己的 Fork 将包含这份说明和 [Hub 工作流](.github/workflows/hub.yml) 的同名分支设为默认，检查工作流后在 Actions 启用。找不到 Hub 时先检查默认分支。
2. 在 Cloudflare 开通 workers.dev 和 R2，创建专用私有桶 **clash-config-hub-data**。默认 Worker 名为 **clash-config-hub**。如有重名，在下一步用变量 HUB_BUCKET 和 HUB_WORKER 指定独立名称。不要复用他人的桶。
3. 在 Fork → Settings → Secrets and variables → Actions 添加下表三项。Cloudflare 令牌仅授予目标账户 Workers Scripts 编辑和账户设置读取。它仍可编辑同账户其他 Worker，建议使用独立账户。

| 类型 | 名称 | 内容 |
|---|---|---|
| Variable | CLOUDFLARE_ACCOUNT_ID | 账户 ID |
| Secret | CLOUDFLARE_API_TOKEN | 部署令牌，仅存于 GitHub |
| Secret | ADMIN_PASSWORD | 密码管理器生成的 32–128 位随机字母、数字、下划线或短横线 |

4. Actions → Hub → Run workflow → **setup**。首次部署自动绑定 Fork 和 R2，设置管理员密码，生成独立下载密钥。在 Cloudflare 的 Worker 页面打开 workers.dev 地址，核对 /version 与提交一致，访问 /admin。保存好密码后删除 GitHub 中的 ADMIN_PASSWORD。再次 setup 会保留 Worker 密钥，不会重设密码。已有部署须先确认 ACTIONS_REPO 对应本 Fork 且桶名一致。
5. 在「供应商」添加 HTTPS Clash 节点订阅，使用不同前缀区分重名节点，保存。创建[细粒度令牌](https://github.com/settings/personal-access-tokens/new?name=clash-config-hub&actions=write)，仅选自己的 Fork，授予 Actions 读写和必要的 Metadata 读取。将其作为 Worker 加密 Secret **ACTIONS_TOKEN**，在「授权设置」测试连接。测试不会执行发布。到期时间可用 ACTIONS_TOKEN_EXPIRES 和 DEPLOY_TOKEN_EXPIRES 记录，填 UTC 时间或 none。失效后手动轮换。
6. 「分流规则」选择预设或粘贴公开 HTTPS INI 直链，不带凭据、查询参数或重定向。点击「生成并发布」，查看运行记录和各客户端状态。在「订阅地址」复制私有链接。下载链接等同于凭据，不要提交到 GitHub。

## 更新

点击「检查更新」后核对提交再确认。当前同步同名上游分支最新提交，不锁定 Release。碰到工作流变更或分支分叉时，请审查后在 GitHub 使用 Sync fork → Update branch，不要强制丢弃本地修改。代码同步与 Cloudflare 部署是两个状态，请另行核对部署结果。

## 自动更新

只有你能管理的公开 GitHub 规则仓库才可以添加推送通知。其他公开地址可直接在后台填写后手动生成。配置 3 个 Worker 加密 Secret。

* ACTIONS_TOKEN 仅授权个人 Fork 的 Actions 读写，使用短有效期，到期前续期。后台手动输入的令牌与此处独立。
* HOOK_SECRET 为 32 字节或以上随机值的十六进制字符串，和来源仓库 Webhook 的密钥保持一致。
* HOOK_CONFIG 示例为 {"repo":"owner/fork","branch":"main","source":"owner/public-rules","ref":"main","path":"rules.ini"}。branch 填 Fork 默认分支，ref 填规则仓库分支。仅支持简单分支名和英文数字等安全路径。

在来源仓库 Settings → Webhooks 添加 https://你的域名/webhook，选 application/json、Push、启用 TLS 校验。202 表示已调度，204 表示忽略或重复。以后台「已发布」为准。手动任务占用时可能返回 409，结束后手动重新投递。新推送可替代未结束的旧自动任务。外部列表内容变更不会触发 INI 更新。

## 客户端与规则校验

- mihomo.yaml 由客户端独立刷新节点。shadowrocket.conf 在配置页导入，节点由手机管理。两者使用同一版 INI，按序核对策略组、规则引用和最终策略。远程列表由客户端读取。
- surge.conf 和 loon.conf 为实验性动态配置。先生成规则，两端默认复用每个启用供应商的主订阅地址。需要单独指定时，在「高级设置」填写对应客户端的专用地址。已有专用地址优先，清空后自动跟随主地址。保存并发布后，在客户端刷新配置。
- [Surge 使用 policy-path](https://manual.nssurge.com/policy-groups/policy-including.html)，[Loon 使用远程订阅](https://nsloon.app/docs/Node/subscription/)和节点过滤。供应商需为对应客户端返回兼容的节点格式。保存时后台不会拉取或转换订阅，固定返回 Clash YAML 的地址可能无法直接使用。自定义 User-Agent 仅适用于 Mihomo。Loon 请确保节点名唯一。iOS 会忽略进程规则。
- Actions 按顺序展开公开纯文本列表，保留重复项，转换端口和 FINAL，校验内容摘要后发布。支持 raw.githubusercontent.com、ruleset.skk.moe、ivelly.com。列表不可用、空白或语法不支持时保留上次动态规则，其他端可继续发布。确认某列表允许为空时，在自己的 INI 单独添加一行 **; hub-allow-empty=https://example.org/file.list**，换成真实完整 URL。只豁免这个地址的空内容。该选项不能绕过主机限制。修改第三方列表后需要重新生成。
- Quantumult X、sing-box 仅供离线实验。每次只上传一个客户端快照，版本不匹配时拒绝使用。存在动态配置时优先使用动态配置。快照含节点凭据且不跟随供应商变更，勿公开。

在有 Node 22、Docker 的本机运行 npm ci --ignore-scripts。准备与线上相同的 rules.ini。按 scripts/job.sh 下载并校验 Linux amd64 版转换器，解压到 .local，执行其中的 docker 转换命令和 npm run templates && node scripts/compile-rules.mjs。将具有唯一节点名的 Clash proxies 文件放在 .local/nodes.yaml。将所有外部列表按 URL 对应有序规则数组放入 .local/lists.json，格式如 {"https://example.org/a.list":["DOMAIN-SUFFIX,example.org"]}。仅支持 DOMAIN、DOMAIN-SUFFIX、DOMAIN-KEYWORD、IP-CIDR、IP-CIDR6。实际使用必须提供完整内容。执行 node scripts/export.mjs quanx / node scripts/export.mjs singbox，检查产物，再到自己的后台上传含节点密码的 .local/export/*.upload.json。每次上限 16 MB，服务器检查版本和基本结构。模板版本不匹配时返回 409。下载路径沿用令牌，文件名为 surge.conf、loon.conf、quantumult-x.conf、sing-box.json。

筛选结果为空、缺少列表或不支持的格式可能终止导出。正则需兼容 JavaScript。sing-box 通过 reject 动作实现纯拒绝策略，混合选择组不提供可选 REJECT。不同客户端的协议支持与参数有差异，请在实际使用前核验。
