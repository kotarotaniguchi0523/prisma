#!/bin/bash
# 式を1回で計算できるか試す。例: fuel.sh 'plainFabric(100, 100).nextId'
mkdir -p /tmp/fuel; cd /tmp/fuel; cp -r /root/amizu/app/* .
for e in "$@"; do cat > app.contract <<C
use { samples, sampleYarns, tiled, leafLace, rope, shaped, edgeOf, Work, plainFabric, grownTo } from "./chart/work.contract"
use { Step } from "./chart/shape.contract"
use { Symbol } from "./chart/symbol.contract"
use { Edge } from "./chart/shape.contract"
use { At, Block, Fabric, drawn, dyed, repeated, cleared, moved, copied, mirroredBlock, rowInserted, rowRemoved } from "./chart/edit.contract"
use { mirroredFabric } from "./chart/mirror.contract"
use { notices } from "./chart/fabric.contract"
use { sheetOf, outline } from "./chart/draw.contract"
fn sleeve(steps: number) -> Edge = edgeOf([Step.Straight(4), Step.Narrow(4, 1, 2), Step.Narrow(2, 1, steps)], 1)
component App:
  state n = 0
  view:
    column:
      text "x"
      text \`\${${e}}\`
C
exact close >/dev/null 2>&1; o=$(exact open / 2>&1 | grep -A1 '^error'); echo "$e => $(exact show 2>&1 | sed -n 2p) $o" | cut -c1-300; done
