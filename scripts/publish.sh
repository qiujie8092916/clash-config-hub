#!/usr/bin/env bash
set -euo pipefail
[[ "$ENDPOINT" =~ ^https://[A-Za-z0-9.-]+$ && ${#TOKEN} -ge 32 ]]
node scripts/compile-rules.mjs
if [[ -s dist/native.rules ]]; then
  curl -fsS --max-time 60 --request PUT -H "Authorization: Bearer $TOKEN" -H "X-Rules-Digest: $(sha256sum dist/native.rules | cut -d' ' -f1)" --data-binary @dist/native.rules "$ENDPOINT/admin/native" || node scripts/compile-rules.mjs --retain
fi
result=$(curl --silent --show-error --fail --max-time 30 --proto '=https' \
  --request PUT --header "Authorization: Bearer $TOKEN" \
  --header 'Content-Type: application/json' --data-binary @dist/bundle.json \
  "$ENDPOINT/admin/templates")
[[ "$result" == saved || "$result" == unchanged ]]
echo "$result"
