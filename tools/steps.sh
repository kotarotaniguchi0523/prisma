#!/bin/bash
# 段の途中で目数が変わる図と、引き返し編みの確かめ。steps の小さな画面で、1つずつ直していく
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
folder=$(mktemp -d); trap '(cd "$folder" && exact close) >/dev/null 2>&1 || true; cd /; rm -r "$folder"' EXIT
cp -r "$here/app/chart" "$here/app/app.json" "$here/app/app.forma" "$here/app/modules" "$here"/tools/steps/* "$folder"; cd "$folder"
exact test
