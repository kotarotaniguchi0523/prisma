#!/bin/bash
# Linux の Exact で画面を映して、画像に撮る。
#   tools/preview.sh build                 アプリを作り直す
#   tools/preview.sh shot URL OUT [操作…]  URL を開き、操作をしてから撮る
# 撮る時の DARK=1 は暗い画面、SIZE=820x1180 は縦向き。
# DATA=フォルダー を渡すと、作品のファイルをそこに残す。同じフォルダーでもう一度撮れば、開き直した時を確かめられる。
# 操作は xdotool の引数を1つの文字列で渡す。例: "mousemove 600 400 click 1"（座標は、枠のぶん右へ4、下へ51 ずれる）
# Linux 版が断る所は、写しを書き換えて避ける。見た目の確認だけに使い、iPad 版とは別に扱う。
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
work=${WORK:-/tmp/tsukurime-preview}
size=${SIZE:-1180x820}
# 写しの1行を置き換える。元の行が変わっていたら、だまって通さずに止める
swap() { python3 -c 'import sys
path, old, new = sys.argv[1:]
text = open(path).read()
if old not in text: sys.exit(f"{path} に、置き換える行がない: {old}")
open(path, "w").write(text.replace(old, new))' "$work/app/$1" "$2" "$3"; }
case $1 in
  build)
    # target は残す。消すと、部品の組み立てに毎回何分もかかる
    mkdir -p "$work/app"; find "$work/app" -mindepth 1 -maxdepth 1 ! -name target -exec rm -rf {} +
    cp -r "$here/app/." "$work/app/"
    # Linux 版は、影を描けない
    swap ui/controls.contract '  box-shadow="0 2px 10px rgb(0 0 0 / 0.10)"' ''
    # 端の動きを後回しにする印は、iPad 版だけにある
    sed -i 's/ -exact-defer-system-gestures="bottom"//' "$work"/app/screens/*.contract
    # Linux 版の部品は、数と文字しか知らせられない。倍率と場所をまとめて渡す2本指の合図は外す
    swap modules/pen/module.contract '    event zoomed(pinch: Pinch)' ''
    sed -i -E '/^ +zoomed=zoom[A-Za-z]*$/d' "$work"/app/screens/editor.contract "$work"/app/ui/frame.contract
    # DOING に、していることを書くと、開いた時からその状態にする。ペンが要る所を撮るため
    if [ -n "${DOING:-}" ]; then sed -i "1i use { At, Block, Side } from \"./chart/shape.contract\"" "$work/app/app.contract"; swap app.contract "firstViewing(openId, chart.id, Doing.Drawing)" "firstViewing(openId, chart.id, $DOING)"; fi
    cd "$work/app" && CARGO_PROFILE_DEV_OPT_LEVEL=${CARGO_PROFILE_DEV_OPT_LEVEL:-2} exact dev linux --once | sed -n 's/^Run //p' > "$work/program"
    cat "$work/program" ;;
  shot)
    url=$2; out=$3; shift 3
    wide=${size%x*}; high=${size#*x}
    display=:$((RANDOM % 9000 + 100))
    # GTK の窓は、枠と題名のぶんだけ大きい
    Xvfb "$display" -screen 0 "$((wide + 8))x$((high + 55))x24" >/dev/null 2>&1 & screen=$!
    trap 'kill $app $screen 2>/dev/null || true' EXIT
    export DISPLAY=$display GDK_BACKEND=x11 GSK_RENDERER=cairo GTK_A11Y=none XDG_DATA_HOME=${DATA:-$(mktemp -d)} GTK_THEME=Adwaita${DARK:+:dark}
    sleep 1
    dbus-run-session "$(cat "$work/program")" --url "$url" > "$XDG_DATA_HOME/app.log" 2>&1 & app=$!
    # 小さい画面では、最初の窓も画面の大きさまで縮む
    initial="$((wide + 8 < 540 ? wide + 8 : 540))x$((high + 55 < 480 ? high + 55 : 480))"
    window=
    for _ in $(seq 60); do
      window=$(xwininfo -root -tree | awk -v size="$initial" 'index($0, " " size "+") {print $1; exit}')
      [ -n "$window" ] && break
      sleep 0.25
    done
    [ -n "$window" ] || { cat "$XDG_DATA_HOME/app.log" >&2; echo "窓が見つかりません" >&2; exit 1; }
    xdotool windowsize "$window" $((wide + 8)) $((high + 55))
    sleep "${WAIT:-3}"
    for step in "$@"; do xdotool $step; sleep 0.7; done
    import -window root -crop "${size}+4+51" +repage "$out" ;;
esac
