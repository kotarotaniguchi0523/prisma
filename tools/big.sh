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
use { Symbol } from "./chart/symbol.contract"
use { many } from "./chart/fabric.contract"
use { At, Block, Drop, Edge, Fabric, Step, edgeOf } from "./chart/shape.contract"
use { Edit, Job, advanced, drawOn, dyeOn, finished, insertAbove, removeAt, result, started } from "./chart/edit.contract"
use { Library, SavedFile, Writing, chartWriting, opened, readOn, wroteOn } from "./chart/library.contract"
use { Version, castOnly, newWork } from "./chart/work.contract"
use { workText } from "./chart/saved.contract"
fn isDone(library: Library) -> bool = match library { case Reading(opening) => opening.left.isEmpty(), case _ => true }
component App:
  state f = castOnly($columns)
  state job = started(Edit.Grow($rows), castOnly($columns))
  state writing = chartWriting("chart-1-1", Version(fabric=castOnly(1), sketch=""))
  state library = Library.Waiting
  action edit:
    job = advanced(job)
  action take:
    f = result(job)
  action tile:
    job = started(Edit.RepeatBlock(Block(row=2, column=1, rows=min(8, $rows - 1), columns=min(8, $columns)), max(1, floor($columns / 8)), max(1, floor(($rows - 1) / 8))), f)
  action ask:
    job = started($edit, f)
  action hand:
    writing = chartWriting("chart-1-1", Version(fabric=f, sketch=""))
  action write:
    writing = wroteOn(writing)
  action open:
    library = opened([SavedFile(name="chart-1-1", text=writing.lines.join("\n")), SavedFile(name="work-1", text=workText(newWork(1, "", castOnly(1))))], 0)
  action read:
    match library:
      case Reading(opening)
        library = readOn(opening)
      case _
        library = library
  view:
    column:
      text (finished(job) ? "→edit done" : "")
      text (writing.left.isEmpty() ? "→write done" : "")
      text (isDone(library) ? "→read done" : "")
      button "edit" press=edit testId="edit"
      button "take" press=take testId="take"
      button "tile" press=tile testId="tile"
      button "ask" press=ask testId="ask"
      button "hand" press=hand testId="hand"
      button "write" press=write testId="write"
      button "open" press=open testId="open"
      button "read" press=read testId="read"
P
  exact open / 2>&1 | sed -n '/^error/,+2p'
  { repeat edit; press take; press tile; repeat edit; press take; } > /dev/null
  press ask; repeat edit; press take; press hand; repeat write; press open; repeat read
  exact close >/dev/null 2>&1 || true
done
