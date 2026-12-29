# Clash Config Hub

[简体中文](README.zh-CN.md) · [Security](SECURITY.md) · [MIT](LICENSE)

Maintain one ACL4SSR-style rule set for Mihomo and Shadowrocket. A single Cloudflare Worker serves both profiles, manages providers in a browser and stores state in one private R2 bucket. No server to operate. Use your own Cloudflare account and your own credentials.

| Client | Private path | Where nodes come from |
| --- | --- | --- |
| Mihomo, Clash Verge Rev, ClashX Meta | `/<token>/mihomo.yaml` | The client refreshes each HTTP provider independently. |
| Shadowrocket | `/<token>/shadowrocket.conf` | Add subscriptions in the app. This file contains policies and rules only. |

The Worker does not proxy traffic, fetch provider URLs or convert arbitrary subscription formats. Each desktop provider must already serve a Mihomo-compatible proxy list. The YAML contains those URLs. **Treat the full link and the downloaded file as credentials.** A shared download token grants access to both paths.

## Deploy

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/qiujie8092916/clash-config-hub/tree/rm)

1. Enable R2 and workers.dev in your Cloudflare account. Use the [deployment wizard](https://developers.cloudflare.com/workers/platform/deploy-buttons/). Check that the selected source contains `wrangler.toml` and the Worker entry point. If the wizard cannot select this revision, use the CLI steps below.
2. Confirm the Worker has one private R2 binding named **CONFIG**. Choose a fresh bucket name for each independent installation. Keep public access off.
3. Under **Workers & Pages → your Worker → Settings → Variables and Secrets**, create the encrypted secrets below. Deploy the changes. Use a password manager to generate a different random 64-character hex string for each value.
4. Open `https://<your-worker>/admin` and sign in with `ADMIN_PASSWORD`. The current admin UI is in Chinese. Add a provider with **添加供应商**, paste its complete HTTPS URL, then click **保存并发布**. The bundled starter policy works without GitHub Actions.
5. Substitute one download token into the appropriate path above and import the full HTTPS URL as a remote profile. If your provider restricts refresh times, open its update window before the client downloads nodes. Check policy choices after import.

| Worker secret | Scope |
| --- | --- |
| `ADMIN_PASSWORD` | Admin UI. Use a single printable ASCII secret without spaces. |
| `DOWNLOAD_TOKENS` | One or more comma-separated URL-safe tokens, at least 32 characters each. No spaces. |
| `PUBLISH_TOKEN` | Optional. Set only for trusted template publishing. |
| `PROVIDER_TOKEN` | Optional legacy provider write API. Leave unset for UI-only deployments. |

### CLI alternative

Use Node 22, npm and Wrangler 4 from a working copy of this project. Change the Worker name and bucket name in `wrangler.toml` if needed. Run the following from the project root with a new bucket.

```sh
npm ci --ignore-scripts
npx wrangler@4 login
npx wrangler@4 r2 bucket create clash-config-hub-data
npx wrangler@4 deploy
npx wrangler@4 secret put ADMIN_PASSWORD
npx wrangler@4 secret put DOWNLOAD_TOKENS
```

The secrets are entered interactively. Downloads and admin data fail closed without their credentials. Never commit local secrets.

## Providers and recovery

Use unique IDs such as `primary` and `backup`. Add prefixes such as `[Primary] ` and `[Backup] ` to distinguish identical names. Select **启用** to enable, **删除** to remove, and **高级设置** for cache path, refresh interval in seconds and User-Agent. Default local paths are `./proxies/<id>.yaml`. Keep at least one source enabled. After saving, refresh the remote profile on each desktop and refresh providers when a URL changes.

The Worker checks syntax and renders the candidate without contacting suppliers. An unreachable URL can still pass. **恢复上一版本** swaps the last two provider states. A concurrent edit returns 409. Reload before retrying. One previous version is retained, including credentials removed from the current version. Revoke obsolete credentials at the supplier.

## Publish your rules

The included [rules.ini](rules.ini) is a small example. The pipeline uses [subconverter-ng](https://github.com/jungley8/subconverter-ng) inside an offline container, then checks group order, rule order, name collisions, client rendering and mock refreshes. Remote rule lists are fetched by the clients. Referenced lists can change independently.

1. In a repository you control, put this project on its deployment branch and enable GitHub Actions. Review the workflow before supplying credentials.
2. Edit `rules.ini`. Supported inputs include HTTPS rule lists, inline GEOIP and FINAL, select and url-test groups with explicit group references or one node regex. Keep an unfiltered dynamic group for the refresh test and a final catch-all. Unsupported conversions fail checks. See [Mihomo url-test](https://wiki.metacubex.one/config/proxy-groups/url-test/) for interval and tolerance.
3. Edit `templates/mihomo.yaml` for desktop DNS/TUN and HTTP defaults. Edit `templates/shadowrocket.conf` for mobile network settings and `templates/defaults.json` for optional mobile selections. Keep private values out of public repositories. The desktop starter disables TUN.
4. Add the same independent `PUBLISH_TOKEN` to Worker Secrets and GitHub Actions secrets. Set repository variables `CONFIG_ORIGIN` to the HTTPS Worker origin without a trailing slash and `AUTO_PUBLISH` to `true`. Publication is restricted to the repository's default branch. Use a protected deployment branch in your own copy.
5. Push a rule change. Only a successful run replaces the R2 template. Refresh client profiles after publishing. A template update does not change providers. The starter is used only when no template object exists. To restore the previous published pair, revert the rule change and publish again.

### Development

With Docker, Bash and Node 22 installed, run `npm ci --ignore-scripts` and `bash scripts/check.sh`. The first run downloads dependencies and pinned container images. Tests use synthetic providers and isolated networking. Regenerate the built-in starter only from reviewed public inputs by copying `dist/bundle.json` to `starter.json`. Never stage private generated profiles. Deploying Worker code and publishing rules are separate operations.

| Symptom | Check |
| --- | --- |
| 403 | Check secret type, length, whitespace and exact token. |
| 422 | Check names, URLs, paths, active sources and template validity. |
| 503 | Verify CONFIG, R2 contents and at least one saved desktop source. |
| No nodes | Verify update window, subscription format and client cache. |

MIT covers the original code. [Mihomo](https://github.com/MetaCubeX/mihomo), [ACL4SSR](https://github.com/ACL4SSR/ACL4SSR), conversion tools and external lists retain their own licenses. No provider credentials or proxy services are included.
