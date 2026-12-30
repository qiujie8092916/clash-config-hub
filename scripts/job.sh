#!/usr/bin/env bash
set -euo pipefail
[[ "$HUB" =~ ^https://[a-zA-Z0-9.-]+$ && "$TASK" =~ ^[a-f0-9-]{36}$ ]]
renew(){
jwt=$(curl -fsS --max-time 20 -H "Authorization: bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=$HUB" | jq -er .value)
echo "::add-mask::$jwt"
}
renew
call() {
  curl -fsS --max-time 30 -X POST -H "Authorization: Bearer $jwt" "$HUB/job/$TASK/$1" "${@:2}"
}
trap 'call failed || true' ERR
echo "Requesting approved INI"
mkdir -p .local
call start >rules.ini
curl --retry 2 -fsSL --max-time 90 https://github.com/Jungley8/subconverter-ng/releases/download/v0.20.0/subconverter-ng_0.20.0_linux_amd64.tar.gz -o .local/ng.tar.gz
echo 'bfc148c3de955813cce0098e60ece30e69b620badf861afdbea993c3460aa610  .local/ng.tar.gz'|sha256sum -c -
tar -xzf .local/ng.tar.gz -C .local subconverter-ng
echo "Converting in isolated container"
call converting
docker run --rm --network none --cap-drop ALL --read-only --security-opt=no-new-privileges --memory 512m -v "$PWD/.local/subconverter-ng:/ng:ro" -v "$PWD/rules.ini:/input.ini:ro" alpine:3.22 /ng convert -config /input.ini -provider -expand=false -url https://stub.invalid/sub >.local/ng.yaml
call validating
npm run templates
node scripts/compile-rules.mjs
renew
if [[ -s dist/native.rules ]]; then
  call native -H "X-Rules-Digest: $(sha256sum dist/native.rules | cut -d' ' -f1)" --data-binary @dist/native.rules || node scripts/compile-rules.mjs --retain
fi
call publish --data-binary @dist/bundle.json
trap - ERR
