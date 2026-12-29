#!/usr/bin/env bash
set -euo pipefail
[[ "$ENDPOINT" =~ ^https://[A-Za-z0-9.-]+$ && ${#TOKEN} -ge 32 ]]
result=$(curl --silent --show-error --fail --max-time 30 --proto '=https' \
  --request PUT --header "Authorization: Bearer $TOKEN" \
  --header 'Content-Type: application/json' --data-binary @dist/bundle.json \
  "$ENDPOINT/admin/templates")
[[ "$result" == saved || "$result" == unchanged ]]
echo "$result"
