#!/bin/bash
# Linux の Exact で画面を映して、画像に撮る。
#   tools/preview.sh build                 アプリを作り直す
#   tools/preview.sh shot URL OUT [操作…]  URL を開き、操作をしてから撮る
# 作り直す時の DARK=1 は暗い画面、SIZE=820x1180 は縦向き。撮る時も同じ SIZE を渡す。
# DATA=フォルダー を渡すと、作品のファイルをそこに残す。同じフォルダーでもう一度撮れば、開き直した時を確かめられる。
# 操作は xdotool の引数を1つの文字列で渡す。例: "mousemove 600 400 click 1"（座標は、枠のぶん右へ4、下へ51 ずれる）
# Linux 版は、状態で変わる線（path の d）と、シートで開く画面を断る。
# 線は linux-preview.patch を当てた Exact で描き、シートの指定はここで外す。見た目の確認だけに使い、iPad 版とは別に扱う。
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
exact=${EXACT_LINUX:?tools/linux-host.sh で作った exact の場所を入れる。docs/linux-preview.md を見る}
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
    swap ui/controls.contract ' navigationPresentation="modal"' ''
    # ペンの面のような自作の部品と、スイッチは、Linux では一緒に使えない。スイッチは絵だけにする
    swap ui/controls.contract 'input type="checkbox" switch checked=value change=on aria-label=label testId=id' 'box width=51 height=31 border-radius=16 background-color=(value ? "chosen" : "rule.strong")'
    # Linux 版は、押している間の見た目を断る
    swap ui/controls.contract '
  :active:
    opacity=0.55' ''
    # Linux 版は、キーボードの組み合わせと、自作の部品を一緒に使えない
    swap ui/controls.contract ' aria-keyshortcuts=keys' ''
    swap screens/editor.contract ' aria-keyshortcuts=keys' ''
    swap screens/editor.contract ' aria-keyshortcuts="Mod+0"' ''
    # Linux 版は、動きを付けられない。色を付けたままにする
    swap screens/editor.contract 'opacity=(screen.prefersReducedMotion ? 0.16 : 0)
                        animation="fade-out 500ms ease-out"' 'opacity=0.16'
    swap screens/editor.contract 'keyframes fade-out:
  from, 60% opacity=0.16
  to opacity=0
' ''
    # Linux 版は、窓の大きさを聞けない。画像と同じ大きさだと答えておく
    swap screens/editor.contract 'resource screen = exactViewport() as shape Screen' "derive screen = Screen(width=${size%x*}, height=${size#*x}, prefersReducedMotion=false)"
    # Linux 版は、時計だけを聞くこともできない。作り直した時刻だと答えておく
    swap app.contract 'resource clock = exactTime() as shape Clock' "derive clock = Clock(epochAtZero=$(date +%s)000)"
    # Linux 版は、線だけが変わっても描き直さない。見えない文字を一緒に変えて、描き直させる
    swap screens/editor.contract 'path d=preview.dot fill="chosen"' 'path d=preview.dot fill="chosen"
                      text `${preview.touched.slice(0, 20)}${preview.line.length}` position="absolute" width=1 height=1 overflow="hidden" font-size=1 color="transparent"'
    # DARK=1 なら、暗い画面の色だけで作る
    if [ -n "${DARK:-}" ]; then sed -i -E 's/light-dark\([^,]+, *([^)]+)\)/light-dark(\1, \1)/' "$work/app/app.forma"; fi
    cd "$work/app" && CARGO_PROFILE_DEV_OPT_LEVEL=2 "$exact" dev linux --once | sed -n 's/^Run //p' > "$work/program"
    cat "$work/program" ;;
  shot)
    url=$2; out=$3; shift 3
    wide=${size%x*}; high=${size#*x}
    display=:$((RANDOM % 9000 + 100))
    # GTK の窓は、枠と題名のぶんだけ大きい
    Xvfb "$display" -screen 0 "$((wide + 8))x$((high + 55))x24" >/dev/null 2>&1 & screen=$!
    trap 'kill $app $screen 2>/dev/null || true' EXIT
    export DISPLAY=$display GDK_BACKEND=x11 GSK_RENDERER=cairo GTK_A11Y=none XDG_DATA_HOME=${DATA:-$(mktemp -d)} GTK_THEME=${THEME:-Adwaita}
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
