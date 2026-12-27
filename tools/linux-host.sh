#!/bin/bash
# 画面を撮るための Exact を作る。使い方: tools/linux-host.sh Exact の場所
# 状態で変わる線を描けるように直した exact と、アプリを組み立てる時に使う部品（linux-sdk）を、target/host-dev に置く。
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
exact=$(cd "$1" && pwd)
patch=$here/tools/linux-preview.patch
sdk=$exact/target/host-dev/linux-sdk
cd "$exact"
git apply --check --reverse "$patch" 2>/dev/null || git apply "$patch"
CARGO_INCREMENTAL=0 cargo build --locked --profile host-dev -p exact-cli
# Exact は、配られた形の時だけ、となりの linux-sdk を使う。リポジトリの中身から同じ形を作る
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
echo "export EXACT_LINUX=$exact/target/host-dev/exact"
