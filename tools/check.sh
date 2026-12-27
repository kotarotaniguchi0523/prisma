#!/bin/bash
# 直した後に、いつも確かめること。どれか1つでも落ちたら、そこで止まる。テストの本数は、書いてある数と比べる
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
"$here/tools/fmt.sh" --check
python3 "$here/tools/unused-uses.py"
cd "$here/app"
exact check ios > /dev/null || { exact check ios; exit 1; }
echo "exact check ios: 通った"
for file in *.test.contract; do
  wanted="$(grep -c '^test ' "$file") tests, 0 failed"
  result=$(exact test "$file" 2>&1) || true
  grep -qx "$wanted" <<< "$result" || { echo "$result"; echo "${file}: 「${wanted}」にならない"; exit 1; }
  echo "${file}: ${wanted}"
done
