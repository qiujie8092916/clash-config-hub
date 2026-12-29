#!/usr/bin/env bash
set -euo pipefail
mkdir -p .local
rm -f .local/runtime/config.yaml
ng=ghcr.io/jungley8/subconverter-ng@sha256:065aa1267ce851015a7e575c213e7cdfdc369f34eec65150d073ca6535d062d8
core=metacubex/mihomo@sha256:56cc59a16cd78486be9d02b48a3d43ce2581c49e3392f16022ce8b79a6599cfd
docker run --rm --network none --entrypoint subconverter-ng -v "$PWD/rules.ini:/input.ini:ro" "$ng" convert -config /input.ini -provider -expand=false -url https://stub.invalid/sub > .local/ng.yaml
npm run templates
npm test
for n in 1 2 3; do
  docker run --rm --network none -v "$PWD/dist/mihomo-$n.yaml:/check.yaml:ro" "$core" -t -f /check.yaml
done
bash test/runtime.sh
