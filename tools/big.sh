#!/bin/bash
# 大きい編み地で、直す、書く、読むが Exact の上限（1回の計算で 65,536 個）に当たらないか、何ミリ秒かかるかを見る。
#   tools/big.sh 目 段 'Edit の式'…    式の中では、編み地を f と書く。例: tools/big.sh 200 201 'Edit.FlipAll' 'insertAbove(f, 3)'
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
columns=$1; rows=$2; shift 2
folder=$(mktemp -d); trap 'cd /; exact close >/dev/null 2>&1 || true; rm -r "$folder"' EXIT
cp -r "$here/app/chart" "$here/app/app.json" "$here/app/app.forma" "$folder"; cp -r "$here/app/modules" "$folder"; cd "$folder"
# 小さい見本の確かめは、ここでは要らない。複数行の物は残る
sed -i '/^assert .*[^[]$/d' chart/*.contract
press() { exact press "$1" 2>&1 | grep -o 'refused because.*' | cut -c1-110 | sed "s/^/  $1: /" || true; }
# 終わったと出るまで押し続ける
repeat() {
  local from=$(date +%s%N) count=0
  while [ $count -lt 400 ]; do
    refused=$(press "$1"); count=$((count + 1))
    [ -n "$refused" ] && { echo "$refused"; break; }
    exact show --json 2>/dev/null | grep -q "→$1 done" && break
  done
  echo "  $1: $count 回、$((($(date +%s%N) - from) / 1000000)) ms"
}
for edit in "$@"; do
  echo "$columns 目 $rows 段 $edit"
  cat > app.contract <<P
use { Symbol, simpleSymbols } from "./chart/symbol.contract"
use { filled, many } from "./chart/fabric.contract"
use { At, Block, Drop, Edge, Fabric, Step, edgeOf } from "./chart/shape.contract"
use { Edit, Job, advanced, drawOn, dyeOn, finished, insertAbove, removeAt, result, started } from "./chart/edit.contract"
use { Reading, canvasRead, hasRead, hasWritten, readOn, readingOf, withWritten, writingOf, wroteOn } from "./chart/library.contract"
use { Canvas, Version, canvasOf, castOnly, edited, newWork, shownChart } from "./chart/work.contract"
component App:
  state f = castOnly($columns)
  state job = started(Edit.Grow($rows), castOnly($columns))
  state writing = writingOf(canvasOf(1, 1, castOnly(1)), 0.75)
  state work = newWork(1, "")
  state reading = readingOf(newWork(1, ""), shownChart(newWork(1, "")))
  state canvas = canvasOf(1, 1, castOnly(1))
  state number = 2
  action edit:
    job = advanced(job)
  action take:
    f = result(job)
  action tile:
    job = started(Edit.RepeatBlock(Block(row=2, column=1, rows=min(8, $rows - 1), columns=min(8, $columns)), max(1, floor($columns / 8)), max(1, floor(($rows - 1) / 8))), f)
  action ask:
    job = started($edit, f)
  action hand:
    writing = writingOf(canvasOf(1, 1, f), 0.75)
    canvas = canvasOf(1, 1, f)
  action write:
    writing = wroteOn(writing)
  // 6色と20種類の記号が1目ずつ替わる編み地
  action mix:
    f = f with { rows: f.rows.map(r => filled(r, r.stitches.map((s, i) => s with { yarn: 2 + i % 6, symbol: simpleSymbols().slice(3, 23).at(i % 20) ?? Symbol.Knit }))) }
  action put:
    work = withWritten(work, writing)
  action open:
    reading = readingOf(work, shownChart(work))
  action read:
    reading = readOn(reading)
  // 1段ずつ染める直しをくり返して、取り消しの履歴をためる
  action edits:
    canvas = edited(canvas, Version(fabric=canvas.now.fabric with { rows: canvas.now.fabric.rows.map((r, i) => i == number - 1 ? r with { stitches: r.stitches.map(s => s with { yarn: s.yarn + 1 }) } : r) }, sketch=""))
    number = number % $rows + 1
  view:
    column:
      text (finished(job) ? "→edit done" : "")
      text (hasWritten(writing) ? "→write done" : "")
      text (hasRead(reading) ? "→read done" : "")
      text (canvas.past.length >= 30 ? "→edits done" : "")
      button "edit" press=edit testId="edit"
      button "take" press=take testId="take"
      button "tile" press=tile testId="tile"
      button "ask" press=ask testId="ask"
      button "hand" press=hand testId="hand"
      button "write" press=write testId="write"
      button "open" press=open testId="open"
      button "mix" press=mix testId="mix"
      button "put" press=put testId="put"
      button "edits" press=edits testId="edits"
      button "read" press=read testId="read"
P
  exact open / 2>&1 | sed -n '/^error/,+2p'
  { repeat edit; press take; press tile; repeat edit; press take; } > /dev/null
  press ask; repeat edit; press take; press hand; repeat write; press put; press open; repeat read; repeat edits
  # 1回で全部を塗り替えられる大きさの時だけ
  if [ $((columns * rows)) -le 1300 ]; then echo "  色と記号を混ぜる"; press mix; press ask; repeat edit; press hand; repeat write; press put; press open; repeat read; fi
  exact close >/dev/null 2>&1 || true
done
