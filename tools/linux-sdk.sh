#!/bin/bash
# Linux で画面を撮るために、アプリを組み立てる時に使う部品（linux-sdk）を、入れてある exact のとなりに置く。
# 使い方: tools/linux-sdk.sh Exact の場所
# Exact は、配られた形の時だけ、となりの linux-sdk を使う。リポジトリの中身から同じ形を作る
set -euo pipefail
exact=$(cd "$1" && pwd)
cli=$(command -v exact) || { echo "exact が見つからない。AGENTS.md の「用意する」を先に行う"; exit 1; }
sdk=$(dirname "$(readlink -f "$cli")")/linux-sdk
cd "$exact"
rm -rf "$sdk"; mkdir -p "$sdk"
git -c core.quotePath=false ls-files | grep -vE '^(apps|docs|issues|llp|trials)/' | tar -cf - -T - | tar -xf - -C "$sdk"
find "$sdk" -type l -delete
# 自作の部品を組み立てる時の、クレートの版を固定する
lock=$(mktemp -d); trap 'rm -r "$lock"' EXIT
mkdir "$lock/src"; echo 'fn main() {}' > "$lock/src/main.rs"; cp Cargo.lock rust-toolchain.toml "$lock"
python3 - "$sdk/host/linux" > "$lock/Cargo.toml" <<'P'
import re, sys
source = open('cli/src/ops/linux/providers.rs').read()
manifest = re.search(r'const MANIFEST: &str = r#"\n(.*?)"#;', source, re.S).group(1)
print(manifest.replace('TRANSPORT', 'desktop').replace('HOSTPATH', f'"{sys.argv[1]}"'))
P
(cd "$lock" && cargo metadata --format-version 1 > /dev/null)
cp "$lock/Cargo.lock" "$sdk/Provider.lock"
echo "$sdk に置いた"
