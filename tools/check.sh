#!/bin/bash
# 直した後に、いつも確かめること。どれか1つでも落ちたら、失敗で終わる。テストの本数は、書いてある数と比べる
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
"$here/tools/fmt.sh" --check
python3 "$here/tools/unused-uses.py"
cd "$here/app"
exact check ios > /dev/null || { exact check ios; exit 1; }
echo "exact check ios: 通った"
# 4つのテストは互いに頼らないので、同時に進める
run() {
  local wanted result
  wanted="$(grep -c '^test ' "$1") tests, 0 failed"
  result=$(exact test "$1" 2>&1) || true
  grep -qx "$wanted" <<< "$result" || { echo "$result"; echo "${1}: 「${wanted}」にならない"; return 1; }
  echo "${1}: ${wanted}"
}
jobs=""
for file in *.test.contract; do run "$file" & jobs="$jobs $!"; done
failed=0; for job in $jobs; do wait "$job" || failed=1; done; exit "$failed"
