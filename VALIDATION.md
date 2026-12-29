# Validation scope

The fork workflow was tested with separate GitHub users, a private R2 bucket, disposable Workers and mock nodes. First deployment requires enabling Actions, provisioning the bucket and supplying credentials. The synced revision was compared against the deployed revision. A failed conversion left both previous profiles byte-identical.

Eight INI fixtures passed Mihomo configuration checks, including five ACL4SSR variants, two Monlor variants and one custom configuration. Remote list contents and real subscriptions were outside the test scope.

Surge, Loon, Quantumult X and sing-box are experimental snapshots. Test inputs used synthetic rule entries per list. All four downloads matched local exports. sing-box check passed. No device-level verification was performed for the other three clients.
