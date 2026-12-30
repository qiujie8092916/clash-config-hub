# Clash Config Hub • Fork edition

[简体中文](README.zh-CN.md) · [Security](SECURITY.md) · [MIT](LICENSE)

A self-hosted Worker manages HTTP providers and serves private client profiles. The owner's GitHub Actions runner converts a public ACL4SSR-style INI with a checksum-pinned subconverter-ng binary. The runner never receives provider secrets. The Admin UI is in Chinese.

## Admin console

Refresh keeps the current login. A secure HttpOnly cookie identifies the session, which expires after 15 minutes of inactivity. Sign out on shared devices. Refresh discards unpublished edits. After a Worker upgrade or a change to a remote rule list, run 生成并发布 in 分流规则 to rebuild the profiles.

The self-hosted shadcn/ui console has six views. Providers stages edits before publishing. Rules generates templates and shows the active version. System compares the latest upstream revision with the deployed code and asks for confirmation. Lab imports experimental snapshots. In Admin → 订阅地址, choose the client file and copy its private URL. Revealed URLs hide after 30 seconds. Administrators can retrieve download credentials through this page. A provider save never starts GitHub Actions. Download tokens and deployment credentials are separate. Authorization shows expiry reminders and tests GitHub connectivity without dispatching a workflow.

Run npm ci --ignore-scripts and npm run build before local development. npm run bundle builds the UI and Worker together using the current Git commit. The console bundles its dependencies locally. See ui/LICENSE.md for shadcn/ui attribution.

## Quick start

**[Fork](https://github.com/qiujie8092916/clash-config-hub/fork)** → **run setup once** → **open /admin**. Use a personal GitHub account. No local Docker installation is needed.

1. Uncheck “Copy the default branch only”. In your fork, make the branch with this README and the [Hub workflow](.github/workflows/hub.yml) the default, keeping its upstream name. Review and enable Actions. If Hub is missing, check the default branch.
2. Activate workers.dev and R2. Create a dedicated private bucket **clash-config-hub-data**. The default Worker name is **clash-config-hub**. Override either with Actions variables HUB_BUCKET and HUB_WORKER if needed. Use an empty bucket for a new installation.
3. In Settings → Secrets and variables → Actions add the following. Restrict the Cloudflare token to Workers Scripts Edit and Account Settings Read on the target account. It can edit other Workers there. Prefer a dedicated account.

| Type | Name | Value |
|---|---|---|
| Variable | CLOUDFLARE_ACCOUNT_ID | Account ID |
| Secret | CLOUDFLARE_API_TOKEN | Deployment token, GitHub only |
| Secret | ADMIN_PASSWORD | 32–128 random URL-safe letters, digits, underscores or hyphens |

4. Actions → Hub → Run workflow → **setup**. First deployment binds the fork and bucket, sets the admin password and generates a separate private download key. Find the workers.dev URL in Cloudflare, compare /version with your commit and sign in at /admin. Keep the password in a password manager and remove ADMIN_PASSWORD from GitHub. Repeating setup preserves existing secrets. Existing deployments must have a matching ACTIONS_REPO and bucket.
5. Add an HTTPS Clash proxy list under 供应商. Use different prefixes for duplicate node names. Save. Create a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new?name=clash-config-hub&actions=write) for this fork only with Actions read/write and mandatory Metadata read. Store it as encrypted Worker secret **ACTIONS_TOKEN**. Test connectivity in 授权设置. This check does not dispatch a job. Optional expiry reminders use ACTIONS_TOKEN_EXPIRES and DEPLOY_TOKEN_EXPIRES with UTC timestamps or none. Rotate manually.
6. In 分流规则 select a preset or paste a direct public HTTPS INI URL without credentials, query or redirects. Click 生成并发布. Check Actions and the client status, then copy your private link from 订阅地址. Treat it as a password.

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

## Profiles and validation

- mihomo.yaml refreshes providers on the client. Import shadowrocket.conf as a profile and manage nodes on the phone. These share one INI revision with ordered checks for groups, rule references and final policy. Clients fetch the referenced lists.
- Experimental surge.conf and loon.conf use [Surge policy-path](https://manual.nssurge.com/policy-groups/policy-including.html) and [Loon remote subscriptions](https://nsloon.app/docs/Node/subscription/). Generate the rules first. Both clients use each enabled provider’s main subscription URL by default. Under 高级设置 (Advanced), set a dedicated URL only for the client that needs it. Clear an override to follow the main URL again. Save and publish, then refresh the profile in the client. Existing overrides take priority.
- Each provider must return compatible nodes to the requesting client. The hub does not fetch or convert subscriptions when you save. A fixed Clash YAML feed may not work. Custom User-Agent applies only to Mihomo. Use unique node names in Loon. iOS ignores process rules.
- Actions expands plain text lists in order including duplicates, maps port rules and FINAL, and checks the content digest at upload. Allowed hosts are raw.githubusercontent.com, ruleset.skk.moe and ivelly.com. Missing, empty or unsupported lists preserve previous dynamic rules while the standard outputs can advance. For an intentionally empty list, add **; hub-allow-empty=https://example.org/file.list** on its own line in your INI with the exact URL. This only permits an empty response from that list. Host restrictions still apply. Regenerate when list contents change.
- Quantumult X and sing-box are offline experiments only. Upload one snapshot per client. Mismatched versions are rejected. Dynamic profiles take priority. Snapshots contain credentials and do not track provider changes. Keep them private.

On a trusted machine with Node 22 and Docker, build the same INI locally with the pinned Linux amd64 binary from scripts/job.sh. Verify the archive checksum there and extract subconverter-ng to .local/. Run the converter command from that script and npm run templates && node scripts/compile-rules.mjs. Supply a Clash proxies YAML in .local/nodes.yaml with unique names and a JSON map of every public rule list URL to its ordered lines in .local/lists.json. Example entry {"https://example.org/a.list":["DOMAIN-SUFFIX,example.org"]}. Only DOMAIN, DOMAIN-SUFFIX, DOMAIN-KEYWORD, IP-CIDR and IP-CIDR6 are supported in snapshots. Never substitute samples for actual rules. Run node scripts/export.mjs quanx / node scripts/export.mjs singbox, check the files and upload .local/export/*.upload.json in your own Admin. This file contains node credentials. Keep local exports private. The four filenames are surge.conf, loon.conf, quantumult-x.conf and sing-box.json under the same authenticated path. Limit 16 MB per upload. The server checks envelope, version and sections only. A template mismatch returns 409. Re-export after changing rules or providers. The additional snapshots are independent of provider enable/disable and do not expire automatically.

Unsupported empty groups or missing rules can fail conversion. sing-box uses reject actions for reject-only policies and omits optional REJECT choices in selectors. Regex syntax must be compatible with JavaScript. Review protocol support and group options in each client. Use trusted inputs only.
