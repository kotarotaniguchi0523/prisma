#!/bin/bash
# Linux の Exact で画面を映して、画像に撮る。
#   tools/preview.sh build                 アプリを作り直す
#   tools/preview.sh shot URL OUT [操作…]  URL を開き、操作をしてから撮る
# 操作は xdotool の引数を1つの文字列で渡す。例: "mousemove 600 400 click 1"
# Linux 版は、状態で変わる線（path の d）と、シートで開く画面を断る。
# 線は linux-preview.patch を当てた Exact で描き、シートの指定はここで外す。見た目の確認だけに使い、iPad 版とは別に扱う。
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
exact=${EXACT_LINUX:-/root/exact/target/host-dev/exact}
work=/tmp/amizu-preview
size=${SIZE:-1180x820}
case $1 in
  build)
    rm -rf "$work/app"; mkdir -p "$work/app"; cp -r "$here/app/." "$work/app/"
    sed -i 's/ navigationPresentation="modal"//' "$work"/app/screens/*.contract
    # ペンの面のような自作の部品と、スイッチは、Linux では一緒に使えない。スイッチは絵だけにする
    sed -i 's/input type="checkbox" switch checked=value change=on aria-label=label testId=id/box width=51 height=31 border-radius=16 background-color=(value ? "chosen" : "rule.strong")/' "$work/app/ui/controls.contract"
    cd "$work/app" && "$exact" dev linux --once | grep -o '/.*' | head -1 > "$work/program"
    cat "$work/program" ;;
  shot)
    url=$2; out=$3; shift 3
    display=:$((RANDOM % 400 + 100))
    Xvfb "$display" -screen 0 "${size}x24" >/dev/null 2>&1 & screen=$!
    trap 'kill $app $screen 2>/dev/null || true' EXIT
    export DISPLAY=$display GTK_THEME=${THEME:-Adwaita} GDK_BACKEND=x11 XDG_DATA_HOME=$(mktemp -d)
    sleep 0.7
    "$(cat "$work/program")" --dev --url "$url" > "$work/app.log" 2>&1 & app=$!
    for _ in $(seq 40); do window=$(xdotool search --onlyvisible --name . 2>/dev/null | head -1) && [ -n "$window" ] && break; sleep 0.25; done
    xdotool windowmove "$window" 0 0 windowsize "$window" "${size%x*}" "${size#*x}"; sleep 1.5
    for step in "$@"; do xdotool $step; sleep 0.6; done
    import -window root "$out" ;;
esac
