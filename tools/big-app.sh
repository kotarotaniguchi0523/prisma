#!/bin/bash
# 大きい図で、開く、残す、一覧に並べる、直す、反転する、書き出すが、Exact の上限に当たらないかを、画面の操作ごと確かめる。
# 1つの計算が上限を超えると、その計算と一緒に、保存も無かったことになる。tools/big.sh は棒針の計算だけを見るので、そこで見えない所を見る。
#   tools/big-app.sh            全部
#   tools/big-app.sh flat lace  名前で選ぶ
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
folder=$(mktemp -d); trap 'cd /; rm -r "$folder"' EXIT
cp -r "$here/app/." "$folder"; cd "$folder"; rm ./*.test.contract
python3 - <<'P'
import math
def crochet(kind, rows): return "\\n".join([f"crochet\\t{kind}\\t{6 if kind == 'round' else 1}\\t"] + rows)
def flat(wide, tall, code="sc"):
    return crochet("flat", [f"brth 1 ch-{wide}"] + [("fl" if r % 2 else "br") + "th 1 " + " ".join(f"{code}/t/{k}" for k in range(wide)) for r in range(1, tall + 1)])
def circle(tall):
    rows = ["fljh 1 ring-0", "fljh 1 " + " ".join(["sc/r/0"] * 6)]
    for r in range(2, tall + 1):
        rows.append("fljh 1 " + " ".join(f"sc/t/{k}" for k in range(6 * (r - 1)) for _ in range(2 if k % (r - 1) == r - 2 else 1)))
    return crochet("round", rows)
def knitting(wide, tall):
    line = lambda r: " ".join(("p" if (r + k) % 2 else "k") + (f"/{2 + k % 3}///0" if k % 4 == 0 else "") for k in range(wide))
    return "\\n".join(["1", "1", "", "", "fl " + " ".join(["co"] * wide)] + [("fl " if r % 2 == 0 else "br ") + line(r) for r in range(1, tall)])
def lace(laps, fold, rings):
    rows = []
    for l in range(laps):
        rows.append(f"lap {fold}")
        for i in range(rings):
            angle = 2 * math.pi / fold * (i + 0.5) / rings; near = 8 + l * 16
            at = lambda d, a=angle: f"{round(-math.sin(a) * d, 2)},{round(math.cos(a) * d, 2)}"
            rows.append(f"ring {at(near)} {at(near + 8)} {at(near)} 3 5,5,5,5 nnn f 1")
            rows.append(f"chain {at(near)} {at(near + 12, angle + 0.1)} {at(near, angle + 0.2)} 0 7,7 n b 1")
    return "\\n".join([f"tatting\\tround\\t{fold}\\t"] + rows)
charts = {
    "knit": (knitting(200, 200), ["print"]),
    "flat": (flat(150, 120), ["print", "insert", "flip"]),
    "tall": (flat(66, 150, "dc"), ["print", "flip"]),
    "wide": (flat(300, 100), ["print", "insert", "flip"]),
    "circle": (circle(50), ["print", "insert"]),
    "lace": (lace(6, 16, 3), ["print"]),
}
steps = {
    "print": '  tap "export"\n  clock +3000\n',
    "insert": '  tap "row-10"\n  tap "row-insert"\n  clock +20000\n  expect sent saveFile times == 2\n  tap "undo"\n  clock +20000\n  expect sent saveFile times == 3\n',
    "flip": '  tap "add-chart"\n  tap "flip-chart"\n  clock +30000\n  expect name "chart-2" == "甲（反転）"\n  tap "row-10"\n  expect tree has "sentence"\n',
}
# いちばん上の段を、ペンで端から端までなぞる。広い図は、鎖1目を15にして開く。座標の決まりは crochet.test.contract の始めにある
for wide in [100, 150, 300]:
    charts[f"across{wide}"] = (flat(wide, 6), [f"stroke{wide}"])
    steps[f"stroke{wide}"] = f'  emit "pen" traced with "{" ".join(f"{(wide + 1.5 - k) * 15},19.5" for k in range(1, wide + 1))}"\n  clock +9000\n  expect tree missing "gave-up"\n  expect enabled "undo"\n  expect sent saveFile times == 2\n'
# 両端で減らす段を積む
def narrow(wide, tall, code="sc"):
    rows = [f"brth 1 ch-{wide}"]
    for r in range(tall):
        total = wide - 2 * r
        rows.append(("fl" if r % 2 == 0 else "br") + "th 1 " + " ".join([f"{code}-2tog/t/0,1"] + [f"{code}/t/{k}" for k in range(2, total - 2)] + [f"{code}-2tog/t/{total - 2},{total - 1}"]))
    return crochet("flat", rows)
charts["narrow"] = (narrow(160, 30), ["stack"])
charts["narrow300"] = (narrow(300, 20), ["stack"])
steps["stack"] = '  tap "row-1"\n  tap "row-stack"\n  clock +9000\n  expect enabled "undo"\n  expect sent saveFile times == 2\n'
# 前々段をすくう目が1つおきに並ぶ図。目を1つ選んで足を下げ、下の段を抜く
def dipped(wide, tall):
    return crochet("flat", [f"brth 1 ch-{wide}"] + [("fl" if r % 2 else "br") + "th 1 " + " ".join(f"dc/t1/{k}" if r > 1 and (k + r) % 2 else f"sc/t/{k}" for k in range(wide)) for r in range(1, tall + 1)])
charts["deep"] = (dipped(150, 60), ["print", "lower"])
charts["deep300"] = (dipped(300, 30), ["print", "lower"])
steps["lower"] = '  tap "row-10"\n  tap "row-insert"\n  clock +20000\n  expect tree missing "gave-up"\n  tap "row-10"\n  tap "row-remove"\n  clock +20000\n  expect tree missing "gave-up"\n  expect sent saveFile times == 3\n'
for name, (text, kinds) in charts.items():
    for kind in kinds:
        open(f"{name}-{kind}.test.contract", "w").write(f'''size 1180x820
answer call "loadFiles" with "=== work-3\\ntsukurime 1\\nwork\\t3\\tふち\\t0.75\\tfalse\\t1\\tfalse\\t\\t1 2 3 4\\nchart\\t1\\t甲\\t\\t\\n{text}"
answer call "saveFile" with true
at "/work/3"

test "{name} {kind}":
  clock +20000
  expect sent saveFile times == 1
{steps[kind]}''')
P
run() { local result; result=$(exact test "$1" 2>&1) || true; grep -qx '1 tests, 0 failed' <<< "$result" && echo "${1%.test.contract}: 大丈夫" || { echo "${1%.test.contract}: $(grep -m1 'verify\.' <<< "$(grep '^  \[' <<< "$result")" | cut -c1-260)"; return 1; }; }
jobs=""
for name in "${@:-}"; do for file in "$name"*.test.contract; do run "$file" & jobs="$jobs $!"; done; done
failed=0; for job in $jobs; do wait "$job" || failed=1; done; exit "$failed"
