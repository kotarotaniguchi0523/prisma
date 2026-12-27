#!/bin/bash
# 書き方をそろえる。exact fmt は1つずつしか見ないので、全部にかける。module.contract は、exact fmt が読めない。
#   tools/fmt.sh          直す
#   tools/fmt.sh --check  直す所があれば、その名前を出して失敗する
set -euo pipefail
cd "$(dirname "$0")/../app"
failed=0
for file in *.contract chart/*.contract screens/*.contract ui/*.contract; do
  result=$(exact fmt ${1:+"$1"} "$file" 2>&1) || { echo "$result"; failed=1; }
done
exit $failed
