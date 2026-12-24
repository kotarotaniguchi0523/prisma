#!/bin/bash
# Linux の Exact で画面を映して、画像に撮る。
#   tools/preview.sh build                 アプリを作り直す
#   tools/preview.sh shot URL OUT [操作…]  URL を開き、操作をしてから撮る
# 操作は xdotool の引数を1つの文字列で渡す。例: "mousemove 600 400 click 1"（座標は、枠のぶん右へ4、下へ51 ずれる）
# Linux 版は、状態で変わる線（path の d）と、シートで開く画面を断る。
# 線は linux-preview.patch を当てた Exact で描き、シートの指定はここで外す。見た目の確認だけに使い、iPad 版とは別に扱う。
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
exact=${EXACT_LINUX:-/root/exact/target/host-dev/exact}
work=/tmp/amizu-preview
size=${SIZE:-1180x820}
case $1 in
  build)
    # target は残す。消すと、部品の組み立てに毎回何分もかかる
    mkdir -p "$work/app"; find "$work/app" -mindepth 1 -maxdepth 1 ! -name target -exec rm -rf {} +
    cp -r "$here/app/." "$work/app/"
    sed -i 's/ navigationPresentation="modal"//' "$work"/app/screens/*.contract
    # ペンの面のような自作の部品と、スイッチは、Linux では一緒に使えない。スイッチは絵だけにする
    sed -i 's/input type="checkbox" switch checked=value change=on aria-label=label testId=id/box width=51 height=31 border-radius=16 background-color=(value ? "chosen" : "rule.strong")/' "$work/app/ui/controls.contract"
    # Linux 版は、窓の大きさを聞けない。画像と同じ大きさだと答えておく
    sed -i "s/resource screen = exactViewport() as shape Screen/derive screen = Screen(width=${size%x*}, height=${size#*x})/" "$work/app/screens/editor.contract"
    cd "$work/app" && CARGO_PROFILE_DEV_OPT_LEVEL=2 "$exact" dev linux --once | sed -n 's/^Run //p' > "$work/program"
    cat "$work/program" ;;
  shot)
    url=$2; out=$3; shift 3
    wide=${size%x*}; high=${size#*x}
    display=:$((RANDOM % 9000 + 100))
    # GTK の窓は、枠と題名のぶんだけ大きい
    Xvfb "$display" -screen 0 "$((wide + 8))x$((high + 55))x24" >/dev/null 2>&1 & screen=$!
    trap 'kill $app $screen 2>/dev/null || true' EXIT
    export DISPLAY=$display GDK_BACKEND=x11 GSK_RENDERER=cairo GTK_A11Y=none XDG_DATA_HOME=$(mktemp -d) GTK_THEME=${THEME:-Adwaita}
    sleep 1
    dbus-run-session "$(cat "$work/program")" --url "$url" > "$XDG_DATA_HOME/app.log" 2>&1 & app=$!
    window=
    for _ in $(seq 60); do
      window=$(xwininfo -root -tree | awk '/540x480/ {print $1; exit}')
      [ -n "$window" ] && break
      sleep 0.25
    done
    xdotool windowsize "$window" $((wide + 8)) $((high + 55))
    sleep "${WAIT:-3}"
    for step in "$@"; do xdotool $step; sleep 0.7; done
    import -window root -crop "${size}+4+51" +repage "$out" ;;
esac
