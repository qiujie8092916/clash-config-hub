#!/usr/bin/env bash
set -euo pipefail
mock="mock-${GITHUB_RUN_ID:-$$}"
core="core-${GITHUB_RUN_ID:-$$}"
mkdir -p .local/runtime/ruleset
trap 'docker stop -t 1 "$core" "$mock" >/dev/null 2>&1 || true' EXIT
docker run --rm -d --network none --name "$mock" -v "$PWD:/app" -w /app node@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e node test/runtime.mjs serve
ready=0
for _ in {1..45}; do
  if docker exec "$mock" node -e "fetch('http://127.0.0.1:18888/stats').catch(()=>process.exit(1))"; then ready=1; break; fi
  sleep 1
done
[[ "$ready" == 1 ]]
docker run --rm -d --network "container:$mock" --name "$core" \
  -v "$PWD/.local/runtime/config.yaml:/root/.config/mihomo/config.yaml:ro" \
  -v "$PWD/.local/runtime/ruleset:/root/.config/mihomo/ruleset:ro" metacubex/mihomo@sha256:56cc59a16cd78486be9d02b48a3d43ce2581c49e3392f16022ce8b79a6599cfd
docker exec "$mock" node test/runtime.mjs verify
