# Clash Config Hub • Fork edition

[简体中文](README.zh-CN.md) · [Security](SECURITY.md) · [MIT](LICENSE)

A self-hosted Worker manages HTTP providers and serves two private client profiles. The owner's GitHub Actions runner converts a public ACL4SSR-style INI with a checksum-pinned subconverter-ng binary. The runner never receives provider secrets. The Admin UI is in Chinese.

## Admin console

The self-hosted shadcn/ui console has six views. Providers stages edits before publishing. Rules generates templates and shows the active version. System compares the latest upstream revision with the deployed code and asks for confirmation. Lab imports experimental snapshots. In Admin → 订阅地址, choose the client file and copy its private URL. Revealed URLs hide after 30 seconds. Administrators can retrieve download credentials through this page. A provider save never starts GitHub Actions. Download tokens and deployment credentials are separate. Authorization shows expiry reminders and tests GitHub connectivity without dispatching a workflow.

Run npm ci --ignore-scripts and npm run build before local development. npm run bundle builds the UI and Worker together using the current Git commit. The console bundles its dependencies locally. See ui/LICENSE.md for shadcn/ui attribution.

## Set up one personal fork

1. Fork a repository containing this edition. The fork's default branch must include .github/workflows/hub.yml and have the same name as the corresponding upstream branch. Include all branches when forking. If Actions → Hub is missing, set the branch containing this README and the Hub workflow as the default in your own fork before continuing. Open **Actions** in the fork and enable the reviewed workflow. Personal accounts only.
2. Create a private R2 bucket clash-config-hub-data. Verify the names in wrangler.toml are unused. In the Fork Settings → Secrets and variables → Actions, store CLOUDFLARE_ACCOUNT_ID as a variable and CLOUDFLARE_API_TOKEN as a secret. Limit this token to the target account, Workers Scripts Edit and Account Settings Read. This can modify other Workers in that account. Prefer an isolated account and rotate or revoke after use. Run Actions → Hub → Run workflow → setup once. Verify /version against the fork commit. Successful sync runs redeploy the reviewed code automatically. If deployment fails, inspect Actions and rerun setup. Review code and workflow changes before granting access.
3. Configure ADMIN_PASSWORD and DOWNLOAD_TOKENS as independent encrypted Worker secrets. Use at least 32 random URL-safe characters for each. A comma separates multiple download tokens. Leave legacy publication secrets unset. Use HTTPS and the workers.dev hostname.
4. Sign in at /admin. Add at least one HTTPS provider returning a Clash proxies list. Save providers before generating. The server validates syntax only. Use distinct prefixes to separate duplicate names.
5. Create a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new?name=clash-config-hub&actions=write) restricted to that fork, Actions read/write and required Metadata read. Choose a short expiry. Set ACTIONS_REPO (owner/repository) and ACTIONS_TOKEN (encrypted secret) on your own Worker. Test the connection in Admin → 授权设置. The test checks owner and workflow status without exercising write access. With both bindings set, administrators can trigger hub.yml without entering a token. Otherwise the dialog accepts a temporary token sent directly to GitHub. Revoke unused tokens. For reminders, record ACTIONS_TOKEN_EXPIRES and DEPLOY_TOKEN_EXPIRES on the Worker as UTC timestamps such as 2027-03-01T00:00:00Z. Update these on rotation. The console warns within 30, 7 and 1 days of expiry. Dates are manually recorded. Use none for a credential with no scheduled expiry. Missing values are treated as unknown. Tokens can still be revoked. A personal access token unused for a year can expire. Renewal is manual. Keep CLOUDFLARE_API_TOKEN exclusively in Actions secrets.
6. Pick a preset or enter a public HTTPS INI without credentials, query or redirects. Click 生成并发布. Wait for 已发布. The Worker stores the last successful pair in one R2 object. Failed jobs preserve it. Refresh the client after publishing. 恢复上一版模板 swaps the last two templates independently of provider history.

| Path | Behavior |
|---|---|
| /<token>/mihomo.yaml | Clients independently refresh enabled providers |
| /<token>/shadowrocket.conf | Add nodes inside the app. This profile contains policies and rules |

## Upgrade and limits

检查更新 compares the upstream branch head with the fork. Review the displayed commit before confirming. This tracks branch head, not a release tag. A moved branch or diverged history can fail. Check the Actions log and the Cloudflare deployment separately. For changed workflows, review the upstream changes and use GitHub Sync fork → Update branch. Never discard local changes to fix conflicts.


## Local checks

Use Node 22, Docker and Bash. Run npm ci --ignore-scripts then bash scripts/check.sh. The live conversion workflow is separate. No real subscription is needed. See VALIDATION.md for the precise test scope.
## Push updates

For a public GitHub INI repository you administer, add these encrypted Worker secrets. Never commit tokens.

* ACTIONS_TOKEN — a short-lived fine-grained token owned by your personal fork owner, limited to that fork, Actions read/write. Renew it before expiry.
* HOOK_SECRET — 32 or more random bytes encoded as hex. Use the identical string in the source repository webhook.
* HOOK_CONFIG — {"repo":"owner/fork","branch":"main","source":"owner/public-rules","ref":"main","path":"rules.ini"}. Use the actual fork default branch. Simple branch and ASCII file names only.

Set a JSON Push webhook on the source repository to https://YOUR-WORKER/webhook with TLS verification. Check recent deliveries. HTTP 202 means queued, 204 means ignored or duplicate. Check Admin for publication. Retry a failed delivery manually. On public sources you cannot administer, use manual generation. Changes inside a referenced list do not trigger INI regeneration. An active manual job can return 409. Re-deliver after completion. A newer signed push supersedes a pending automatic job.

## Experimental offline profiles

Surge, Loon, Quantumult X and sing-box need private node snapshots. Do not send them to Actions. On a trusted machine with Node 22 and Docker, build the same INI locally with the pinned Linux amd64 binary from scripts/job.sh. Verify the archive checksum there and extract subconverter-ng to .local/. Run the converter command from that script and npm run templates. Supply a Clash proxies YAML in .local/nodes.yaml with unique names and a JSON map of every public rule list URL to its ordered lines in .local/lists.json. Example entry {"https://example.org/a.list":["DOMAIN-SUFFIX,example.org"]}. Only DOMAIN, DOMAIN-SUFFIX, DOMAIN-KEYWORD, IP-CIDR and IP-CIDR6 are supported in snapshots. Never substitute samples for actual rules. Run node scripts/export.mjs, check the files and upload .local/export/profiles.json in your own Admin. This file contains node credentials. Keep local exports private. The four filenames are surge.conf, loon.conf, quantumult-x.conf and sing-box.json under the same authenticated path. Limit 16 MB combined. The server checks envelope, version and sections only. A template mismatch returns 409. Re-export after changing rules or providers. The additional snapshots are independent of provider enable/disable and do not expire automatically.

Unsupported empty groups or missing rules can fail conversion. sing-box uses reject actions for reject-only policies and omits optional REJECT choices in selectors. Regex syntax must be compatible with JavaScript. Review protocol support and group options in each client. Use trusted inputs only.
