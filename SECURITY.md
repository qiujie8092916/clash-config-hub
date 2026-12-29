# Security

Report vulnerabilities privately to the repository owner. Never post live links, credentials, downloaded profiles, private DNS settings or unredacted logs in issues.

Use separate high-entropy credentials for administration, downloads and publishing. Keep R2 private. A URL is a bearer credential and may appear in browser history, sync and access logs. Disable URL logging or redact paths. Do not use third-party profile validators. Replace exposed tokens and revoke leaked upstream credentials.

The UI keeps its password in page memory and clears it after 15 minutes of inactivity. This is not server-side revocation. Rotate the Worker secret to revoke it. Consider Cloudflare Access for the admin routes and rate limits at the edge. The publisher controls client routing and DNS. Protect workflow files, repository variables, branch permissions and publishing secrets. Never grant untrusted pull requests access to deployment credentials.

Provider saves validate syntax, not reachability. Back up the private bucket before migrations. A previous version may retain deleted credentials.
