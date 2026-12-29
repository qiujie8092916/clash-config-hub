# Clash Config Hub

[English](README.md) · [安全说明](SECURITY.md) · [MIT](LICENSE)

用一份 ACL4SSR 风格的 INI 管理 Mihomo 与 Shadowrocket 的策略组和分流规则。一个 Cloudflare Worker 提供订阅下载与供应商管理页面，一个私有 R2 存储桶保存数据。每个使用者独立部署，无需自建服务器。

| 客户端 | 订阅路径 | 节点来源 |
| --- | --- | --- |
| Clash Verge Rev、ClashX Meta 等 Mihomo 客户端 | `/<token>/mihomo.yaml` | 客户端分别向各供应商更新 |
| Shadowrocket | `/<token>/shadowrocket.conf` | 在手机首页自行添加供应商，配置仅包含策略和规则 |

Worker 不代理流量，也不会主动拉取供应商订阅。桌面端要求上游提供 Mihomo 能读取的节点列表。下载的 YAML 包含供应商地址，**完整链接和文件都必须保密**。同一个下载凭据能访问两种格式。

## 快速部署

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/qiujie8092916/clash-config-hub/tree/rm)

1. 开通 Cloudflare R2 和 workers.dev。点击部署按钮，检查导入的代码中包含 `wrangler.toml` 和 `worker.mjs`。向导不能识别当前版本时可使用下方命令部署。
2. 确认 Worker 只绑定一个名为 `CONFIG` 的私有 R2。每套部署使用独立的桶，不要打开公共访问。
3. 在 Workers & Pages → 你的 Worker → 设置 → 变量和机密中，以 **Secret** 类型分别添加管理员密码和下载凭据，然后部署生效。建议用密码管理器分别生成独立的 64 位十六进制随机值。
4. 访问 `https://你的域名/admin`。使用管理员密码登录，点击「添加供应商」，填入标识与完整 HTTPS 地址，点击「保存并发布」。内置基础规则可以直接使用，无需先配置 Actions。
5. 将上表路径中的 `<token>` 换成一个下载凭据，拼接到 Worker 的 HTTPS 域名后。桌面客户端新增远程配置，Shadowrocket 在「配置」中添加 URL。若供应商限制更新时段，客户端获取节点前先打开更新开关。

| Secret | 用途 |
| --- | --- |
| `ADMIN_PASSWORD` | 后台密码，使用不含空格的 ASCII 字符 |
| `DOWNLOAD_TOKENS` | 下载凭据，多个用英文逗号分隔，不加空格。单个至少 32 位，只用字母、数字、下划线和短横线 |
| `PUBLISH_TOKEN` | 可选，允许受信任的工作流发布模板 |
| `PROVIDER_TOKEN` | 可选，兼容独立写入供应商的 API，只用管理页面时留空 |

### 命令行部署

使用 Node 22、npm 和 Wrangler 4。在项目目录下执行。若修改了 `wrangler.toml` 中的桶名，创建命令也要同步调整。

```sh
npm ci --ignore-scripts
npx wrangler@4 login
npx wrangler@4 r2 bucket create clash-config-hub-data
npx wrangler@4 deploy
npx wrangler@4 secret put ADMIN_PASSWORD
npx wrangler@4 secret put DOWNLOAD_TOKENS
```

按提示分别输入密钥，切勿写进仓库。

## 日常维护

- 为每家供应商设置唯一标识，可用 `[Primary] `、`[Backup] ` 等前缀区分同名节点。
- 可修改地址、启停或删除来源，至少保留一个启用来源。高级设置可调整缓存路径、刷新间隔和 User-Agent。默认缓存路径为 `./proxies/<标识>.yaml`。
- 保存时会检查格式并尝试渲染，不测试供应商是否可用。发布后在桌面端更新远程配置，改过 URL 的来源建议再刷新节点。
- 「恢复上一版本」会交换当前和上一版供应商配置。旧地址可能仍保存在上一版，废弃凭据请在供应商侧撤销。出现并发冲突时重新加载再编辑。

## 自动发布自定义规则

1. 将完整项目放入自己管理的仓库并启用 GitHub Actions。配置密钥前请审查工作流。
2. 参考 [rules.ini](rules.ini) 编辑规则。支持 HTTPS 规则列表、内联 GEOIP 和 FINAL、select 和 url-test、显式组引用或单个节点正则。保留一个不带筛选条件的动态组用于刷新测试，并保留兜底规则。参考 [Mihomo 测速组文档](https://wiki.metacubex.one/config/proxy-groups/url-test/)。
3. 桌面 DNS、TUN 与供应商默认参数在 `templates/mihomo.yaml`，示例默认关闭 TUN。手机专属参数在 `templates/shadowrocket.conf`，默认选择在 `templates/defaults.json`。不要把私人网络设置提交到公开仓库。
4. 在 Worker 和 GitHub Actions 两处配置相同的独立密钥 `PUBLISH_TOKEN`。GitHub 仓库变量 `CONFIG_ORIGIN` 填 Worker 的 HTTPS 源地址，末尾不带斜杠，`AUTO_PUBLISH` 填 `true`。
5. 工作流仅在自己仓库的默认分支发布，请保护该分支。提交 INI 后，工作流通过隔离的 subconverter-ng 转换，核对规则顺序、分组和两端渲染，再用模拟节点测试独立刷新。通过后才更新 R2 模板，失败保留原版本。客户端自行下载外部规则集。
6. 更新成功后刷新客户端。需要恢复规则时，撤销对应的规则改动并重新发布。供应商数据与模板独立。只有尚未发布模板时才使用内置示例。

## 本地测试与排障

准备 Bash、Docker 和 Node 22，依次执行 `npm ci --ignore-scripts`、`bash scripts/check.sh`。首次会下载依赖和固定版本镜像。若需要更新内置示例，用审核过的公开输入生成后将 `dist/bundle.json` 复制为 `starter.json`。不要提交含私人配置的生成文件。

| 现象 | 排查方向 |
| --- | --- |
| 403 | 密钥类型、长度、空格和凭据是否匹配 |
| 409 | 另一设备已保存，重新加载 |
| 422 | URL、重名、路径、启用数量及模板有效性 |
| 503 | CONFIG 绑定、模板和已保存供应商 |
| 无节点 | 供应商更新开关、格式、客户端缓存 |

原创代码采用 MIT。第三方工具、内核和外部规则集遵循各自许可证。项目不提供节点。
