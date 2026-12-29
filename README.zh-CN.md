# Clash Config Hub · Fork 版

[English](README.md) · [安全说明](SECURITY.md)

每个用户只维护自己的 Fork。GitHub Actions 负责转换公开 INI，Cloudflare Worker 管理订阅和发布，私有 R2 保存个人配置及上一版模板。真实供应商地址只由用户自己的 Worker 和客户端使用。

## 管理后台

后台采用 shadcn/ui。供应商页面可集中编辑、启停和删除，点击「保存并发布」后才生效。分流规则页面可手动生成模板和恢复上一版。系统升级页面先检查提交差异，确认后再部署。实验室用于导入四种客户端快照。管理员在「订阅地址」中选择文件并复制私有链接。查看后 30 秒自动隐藏。请像保护密码一样保护这些链接。

日常保存供应商不触发 GitHub Actions。授权设置页面可测试连接并查看到期提醒。Cloudflare 部署密钥只放在 GitHub Actions Secret。

本地开发先运行 npm ci --ignore-scripts 和 npm run build。npm run bundle 将前端和 Worker 打包到一起，版本号取当前 Git 提交。组件许可见 ui/LICENSE.md。

## 首次接入

1. Fork 包含本版源码的上游。确保个人 Fork 默认分支中有 .github/workflows/hub.yml，且上游存在同名分支。必要时复制全部分支，再设置个人 Fork 默认分支。在 Actions 页面审阅并启用工作流。当前支持个人账户。请在 Fork 时包含全部分支。若 Actions 中没有 Hub，请将自己 Fork 中包含本说明与 Hub 工作流的分支设为默认分支。
2. 在 Cloudflare 新建私有 R2 桶 clash-config-hub-data，确认 wrangler.toml 中的名称没有与其他资源冲突。在 Fork 的 Settings → Secrets and variables → Actions 中添加变量 CLOUDFLARE_ACCOUNT_ID 和密钥 CLOUDFLARE_API_TOKEN。仅授予目标账户 Workers 脚本编辑、帐户设置读取。该权限也可以修改同账户其他 Worker，建议独立账户并定期轮换。审查代码和工作流后运行 Actions → Hub → Run workflow → setup。核对 /version 对应提交。同步成功后会自动部署，失败可排查后重新运行 setup。
3. 在 Worker 加密 Secret 中设置 ADMIN_PASSWORD 和 DOWNLOAD_TOKENS。分别生成至少 32 位随机字母、数字、短横线或下划线，多个下载令牌用英文逗号分隔。旧发布密钥留空。
4. 打开 https://你的域名/admin ，先添加并保存至少一个返回 Clash proxies 列表的 HTTPS 供应商。同名节点可按供应商设置不同前缀。保存只校验格式。
5. 打开 [GitHub 细粒度授权页](https://github.com/settings/personal-access-tokens/new?name=clash-config-hub&actions=write)，只选自己的 Fork，授予 Actions 读写和必要的 Metadata 只读，设置较短有效期。在自己的 Worker 中设置 ACTIONS_REPO（所有者/仓库名）和加密的 ACTIONS_TOKEN，在后台「授权设置」测试连接。测试仅核对所有者和工作流状态，未测试写权限。配置后管理员可直接触发 hub.yml。未配置时仍可临时填入令牌，由浏览器直连 GitHub。不再使用时请在 GitHub 撤销。可在 Worker 里记录 ACTIONS_TOKEN_EXPIRES 和 DEPLOY_TOKEN_EXPIRES，使用 UTC 时间，例如 2027-03-01T00:00:00Z。打开后台时会在剩余 30、7、1 天内提醒。无固定到期日填 none，未设置表示未知。令牌仍可能被撤销，GitHub 个人令牌连续一年未使用会被撤销。到期时间需要手动维护，续期后请同步更新。
6. 选择预设或粘贴无凭据、无查询参数、不重定向的 HTTPS 公开 INI。点击「生成并发布」，等待「已发布」后刷新客户端。失败时继续提供上一版。「恢复上一版模板」可交换最近两版模板，供应商独立回退。
7. Mihomo 导入 https://你的域名/下载令牌/mihomo.yaml ，由客户端各自更新供应商。Shadowrocket 在应用中单独添加节点，在配置页下载 https://你的域名/下载令牌/shadowrocket.conf 。

## 更新

点击「检查更新」后核对提交再确认。当前同步同名上游分支最新提交，不锁定 Release。碰到工作流变更或分支分叉时，请审查后在 GitHub 使用 Sync fork → Update branch，不要强制丢弃本地修改。代码同步与 Cloudflare 部署是两个状态，请另行核对部署结果。

## 自动更新

只有你能管理的公开 GitHub 规则仓库才可以添加推送通知。其他公开地址可直接在后台填写后手动生成。配置 3 个 Worker 加密 Secret。

* ACTIONS_TOKEN 仅授权个人 Fork 的 Actions 读写，使用短有效期，到期前续期。后台手动输入的令牌与此处独立。
* HOOK_SECRET 为 32 字节或以上随机值的十六进制字符串，和来源仓库 Webhook 的密钥保持一致。
* HOOK_CONFIG 示例为 {"repo":"owner/fork","branch":"main","source":"owner/public-rules","ref":"main","path":"rules.ini"}。branch 填 Fork 默认分支，ref 填规则仓库分支。仅支持简单分支名和英文数字等安全路径。

在来源仓库 Settings → Webhooks 添加 https://你的域名/webhook，选 application/json、Push、启用 TLS 校验。202 表示已调度，204 表示忽略或重复。以后台「已发布」为准。手动任务占用时可能返回 409，结束后手动重新投递。新推送可替代未结束的旧自动任务。外部列表内容变更不会触发 INI 更新。

## 实验性功能 · 四种本地快照

Surge、Loon、Quantumult X、sing-box 需要节点和规则快照。它们和后台的供应商启停独立，不能自动跟随。节点或规则发生变动后请重新导出。切勿提交节点文件或在 Actions 处理真实节点。

在有 Node 22、Docker 的本机运行 npm ci --ignore-scripts。准备与线上相同的 rules.ini。按 scripts/job.sh 下载并校验 Linux amd64 版转换器，解压到 .local，执行其中的 docker 转换命令和 npm run templates。将具有唯一节点名的 Clash proxies 文件放在 .local/nodes.yaml。将所有外部列表按 URL 对应有序规则数组放入 .local/lists.json，格式如 {"https://example.org/a.list":["DOMAIN-SUFFIX,example.org"]}。仅支持 DOMAIN、DOMAIN-SUFFIX、DOMAIN-KEYWORD、IP-CIDR、IP-CIDR6。实际使用必须提供完整内容。执行 node scripts/export.mjs，检查产物，再到自己的后台上传含节点密码的 .local/export/profiles.json。合计上限 16 MB，服务器检查版本和基本结构。模板版本不匹配时返回 409。下载路径沿用令牌，文件名为 surge.conf、loon.conf、quantumult-x.conf、sing-box.json。

筛选结果为空、缺少列表或不支持的格式可能终止导出。正则需兼容 JavaScript。sing-box 通过 reject 动作实现纯拒绝策略，混合选择组不提供可选 REJECT。不同客户端的协议支持与参数有差异，请在实际使用前核验。
