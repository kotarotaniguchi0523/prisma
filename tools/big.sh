#!/bin/bash
# 大きい編み地で、ペンを離す前に見せる、直す、書く、読む、刷るが Exact の上限（1回の計算で 65,536 個）に当たらないか、何ミリ秒かかるかを見る。
#   tools/big.sh 目 段 'Edit の式'…    式の中では、編み地を f と書く。例: tools/big.sh 200 201 'Edit.FlipAll' 'insertAbove(3)'
# KINDS で編み地を選ぶ。plain は8目8段のくり返しだけ、tall は上下2回だけの高いくり返し、
# beside は1、2、4、6、8、12段の模様を横に並べた物（48目から）、mix は6色と20種類の記号、
# mesh は1段おきに2目一度と掛け目、lace はそれを全部の段に、cross は全部の段に1目の交差、gather は全部が2目一度。
# 例: KINDS="lace cross" tools/big.sh 100 60 'Edit.FlipAll'
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
columns=$1; rows=$2; shift 2
folder=$(mktemp -d); trap '(cd "$folder" && exact close) >/dev/null 2>&1 || true; cd /; rm -r "$folder"' EXIT
cp -r "$here/app/chart" "$here/app/crochet" "$here/app/tatting" "$here/app/app.json" "$here/app/app.forma" "$folder"; cp -r "$here/app/modules" "$folder"; cd "$folder"
# 小さい見本の確かめは、ここでは要らない。複数行の物は残る
# macOS の sed でも動く書き方
sed -i.bak '/^assert .*[^[]$/d' chart/*.contract crochet/*.contract tatting/*.contract; rm chart/*.bak crochet/*.bak tatting/*.bak
milliseconds() { perl -MTime::HiRes=time -e 'printf "%d", time * 1000'; }
press() { exact press "$1" 2>&1 | grep -o 'refused because.*' | cut -c1-110 | sed "s/^/  $1: /" || true; }
# 終わったと出るまで押し続ける
repeat() {
  local from=$(milliseconds) count=0 over=0
  while [ $count -lt 400 ]; do
    # アプリと同じに、進めるたびに数え、上限を超えたら少なくしてやり直す
    press again; refused=$(press "$1"); count=$((count + 1))
    [ -n "$refused" ] && over=$((over + 1))
    [ $over -gt 6 ] && { echo "$refused"; break; }
    [ -n "$refused" ] && continue
    press settle
    exact show --json 2>/dev/null | grep -q "→$1 done" && break
  done
  echo "  $1: $count 回（やり直し $over 回）、$(($(milliseconds) - from)) ms"
}
for edit in "$@"; do
for kind in ${KINDS:-plain mix lace cross}; do
  echo "$columns 目 $rows 段 $kind $edit"
  # 敷き詰める模様の高さと、横の回数。beside は、高さの違う模様を8目ずつ横に並べる
  across=$((columns < 8 ? 1 : columns / 8))
  case $kind in
    plain) heights=$((rows > 8 ? 8 : rows - 1)) ;;
    tall) heights=$((rows > 2 ? (rows - 1) / 2 : 1)) ;;
    beside) heights='1 2 4 6 8 12'; across=1 ;;
    *) heights= ;;
  esac
  cat > app.contract <<P
use { Symbol, simpleSymbols } from "./chart/symbol.contract"
use { addRow, castOn, filled, many, settledTries } from "./chart/fabric.contract"
use { At, Block, Drop, Edge, Fabric, Step, fabricOf, stagesOf } from "./chart/shape.contract"
use { Edit, Job, advanced, finished, insertAbove, refusalOf, removeAt, result, shapeRefusal, shapeTo, started } from "./chart/edit.contract"
use { remedies } from "./chart/remedy.contract"
use { Reading, canvasRead, hasRead, hasWritten, readOn, readingOf, withWritten, writingOf, wroteOn } from "./chart/library.contract"
use { Drawn, Included, Printed, griddedOn, hasPrinted, printingOf } from "./chart/print.contract"
use { sheetOf } from "./chart/draw.contract"
use { dyePreview, symbolPreview } from "./chart/preview.contract"
use { Canvas, Version, canvasOf, castOnly, dyedYarns, edited, newWork, shownChart } from "./chart/work.contract"
fn patternOf(kind: string, number: number) -> Symbol[]:
  let half = range(floor($columns / 2))
  let isLace = kind == "lace" || number % 2 == 1
  kind == "gather" ? many(Symbol.Ssk, $columns) : kind == "cross" ? half.map(i => Symbol.RightCross(1, 1, false, false)) : kind == "mix" ? range($columns).map(i => simpleSymbols().slice(3, 23).at((i + number) % 20) ?? Symbol.Knit) : isLace ? half.map(i => [Symbol.K2tog, Symbol.YarnOver]).flat() : many(Symbol.Knit, $columns)
fn heights() -> number[] = [$(echo $heights | tr ' ' ,)]
component App:
  state f = castOnly($columns)
  state job = started(Edit.Stretch($rows, 0, 0), castOnly($columns))
  state writing = writingOf(canvasOf(1, 1, castOnly(1)), 0.75)
  state work = newWork(1, "")
  state reading = readingOf(newWork(1, ""), shownChart(newWork(1, "")))
  state canvas = canvasOf(1, 1, castOnly(1))
  state number = 2
  state printing = printingOf(newWork(1, ""), Included(numbers=true, legend=true, words=true), [])
  state tries = 0
  state refusal = ""
  state stroke = 0
  state drawn: At[] = []
  state seen = 0
  state tiles = 0
  derive unit = heights().at(tiles) ?? 1
  derive steep = stagesOf([Step.Narrow(1, 1, max(1, min(f.rows.length, floor($columns / 2)) - 2))])
  action edit:
    job = advanced(job, tries)
  action take:
    f = result(job)
  action tile:
    job = started(Edit.RepeatBlock(Block(row=2, column=1 + tiles * 8, rows=unit, columns=min(8, $columns)), $across, max(1, floor(($rows - 1) / unit))), f)
    tiles = tiles + 1
  // 模様の編み地を、下から1段ずつ編む
  action weave:
    let below = f.rows.at(-1) ?? castOn($columns, 1)
    let next = addRow(below, patternOf("$kind", f.rows.length + 1), f.rows.length * 1000)
    f = fabricOf(f.rows.concat(["$kind" == "mix" ? filled(next, next.stitches.map((s, i) => s with { yarn: 2 + i % 6 })) : next]), 1000000)
  action again:
    tries = tries + 1
  action settle:
    tries = settledTries(tries)
  action check:
    refusal = \`\${refusalOf(f, $edit)} \${shapeRefusal(f, shapeTo(f, steep, steep, 1))} \${remedies(f, 3).length}\`
  // ペンを離す前に見せる形。横、縦、斜め、塗りつぶしの線で、記号と糸を順に見る
  action draw:
    let strokes = [range($columns).map(i => At(row=3, column=i + 1)), range($rows).map(i => At(row=i + 1, column=5)), range(min($columns, $rows)).map(i => At(row=i + 1, column=i + 1)), range(min(3000, $columns * ($rows - 1))).map(i => At(row=2 + floor(i / $columns), column=1 + i % $columns))]
    drawn = strokes.at(stroke) ?? []
    stroke = (stroke + 1) % 4
  action symbols:
    seen = symbolPreview(sheetOf(f, 0.75, 0.4), f, drawn, Symbol.RightCross(1, 1, false, false)).line.length
  action dyes:
    seen = dyePreview(sheetOf(f, 0.75, 0.4), f, drawn, 2).changed.length
  action ask:
    tries = 0
    job = started($edit, f)
  action hand:
    tries = 0
    writing = writingOf(canvasOf(1, 1, f), 0.75)
    canvas = canvasOf(1, 1, f)
  action write:
    writing = wroteOn(writing, tries)
  action paper:
    tries = 0
    printing = printingOf(newWork(1, "") with { yarns: dyedYarns() }, Included(numbers=true, legend=true, words=true), [Printed(name="", drawn=Drawn.Grid(f))])
  action print:
    printing = griddedOn(printing, tries)
  action put:
    work = withWritten(work, writing)
  action open:
    tries = 0
    reading = readingOf(work, shownChart(work))
  action read:
    reading = readOn(reading, tries)
  // 1段ずつ染める直しをくり返して、取り消しの履歴をためる
  action edits:
    canvas = edited(canvas, Version(fabric=canvas.now.fabric with { rows: canvas.now.fabric.rows.map((r, i) => i == number - 1 ? r with { stitches: r.stitches.map(s => s with { yarn: s.yarn + 1 }) } : r) }, sketch=""))
    number = number % $rows + 1
  view:
    column:
      text (finished(job) ? "→edit done" : "")
      text (f.rows.length >= $rows ? "→weave done" : "")
      text (hasWritten(writing) ? "→write done" : "")
      text (hasRead(reading) ? "→read done" : "")
      text (canvas.past.length >= 30 ? "→edits done" : "")
      text (hasPrinted(printing) ? "→print done" : "")
      text refusal
      button "paper" press=paper testId="paper"
      button "print" press=print testId="print"
      button "edit" press=edit testId="edit"
      button "take" press=take testId="take"
      button "tile" press=tile testId="tile"
      button "weave" press=weave testId="weave"
      button "again" press=again testId="again"
      button "settle" press=settle testId="settle"
      button "check" press=check testId="check"
      text \`→seen \${seen}\`
      button "draw" press=draw testId="draw"
      button "symbols" press=symbols testId="symbols"
      button "dyes" press=dyes testId="dyes"
      button "ask" press=ask testId="ask"
      button "hand" press=hand testId="hand"
      button "write" press=write testId="write"
      button "open" press=open testId="open"
      button "put" press=put testId="put"
      button "edits" press=edits testId="edits"
      button "read" press=read testId="read"
P
  exact open / 2>&1 | sed -n '/^error/,+2p'
  if [ -n "$heights" ]; then
    { repeat edit; press take; for _ in $heights; do press tile; repeat edit; press take; done; } > /dev/null
  else repeat weave | grep refused || true
  fi
  press check
  for stroke in 横 縦 斜め 塗りつぶし; do
    press draw
    for tool in symbols dyes; do
      from=$(milliseconds); press $tool
      echo "  ペン $stroke $tool: $(($(milliseconds) - from)) ms、$(exact show --json 2>/dev/null | grep -o '→seen [0-9]*' | head -1)"
    done
  done
  press ask; repeat edit; press take; press hand; repeat write; press put; press open; repeat read; press paper; repeat print
  [ $kind = plain ] && repeat edits
  exact close >/dev/null 2>&1 || true
done
done
