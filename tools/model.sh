#!/bin/bash
# 設計のモデルを、実例ごとコンパイルする。使い方: SOUTHER=souther.jar の場所 tools/model.sh
set -euo pipefail
cd "$(dirname "$0")/../docs/model"
jar=${SOUTHER:?souther.jar の場所を入れる}
out=$(mktemp -d); trap 'rm -r "$out"' EXIT
# 文字の設定が UTF-8 でないと、日本語のファイルを読めない
[ "$(uname)" = Darwin ] && export LC_ALL=en_US.UTF-8 || export LC_ALL=C.UTF-8
compile() {
  local name=$1; shift
  if ${JAVA:-java} -Xss16m -jar "$jar" compile --lang ja "$@" -d "$out/$name" > "$out/$name.log" 2>&1
  then echo "$name: 通った"
  else grep -v '^wrote' "$out/$name.log"; echo "$name: 通らない"; exit 1
  fi
}
# 4つは互いに頼らないので、同時に進める
compile 棒針 domain/*.sou & jobs=$!
compile かぎ針 domain/crochet/*.sou & jobs="$jobs $!"
compile タティング domain/tatting/*.sou & jobs="$jobs $!"
# 画面と操作は、ほかのモデルの型を借りる
compile 画面と操作 app-state/*.sou domain/{symbols,fabric,edges,repeat,mirror,placement,ranges,size}.sou domain/crochet/{symbols,fabric,edit,circle}.sou domain/tatting/motif.sou & jobs="$jobs $!"
failed=0; for job in $jobs; do wait "$job" || failed=1; done; exit "$failed"
