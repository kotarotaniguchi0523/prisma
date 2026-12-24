# 編み図アプリ

iPad の中だけで使う、棒針の編み図を描くアプリです。画面と編み地の計算は [Exact](https://github.com/expo/exact) の Contract、ペンの線だけ PencilKit（Swift）で書いています。

設計の元は `../domain` と `../app-state` の Souther、決まりは `../AGENTS.md`、まだ決まっていない所の仮の答えは `../design/design-doc.md` にあります。

## 中身

| 場所 | 役目 |
| --- | --- |
| `app/chart/` | 編み地。目のつながり、形、直し、反転、線の計算。画面を知らない |
| `app/ui/` | 部品。編み図の紙、記号の一覧、下の欄 |
| `app/screens/` | 一覧、編集、新しい作品と図、設定、書き出し |
| `app/modules/store/` | 作品をファイルに残す所。中身の書き方は `app/chart/saved.contract`、読み書きの手順は `app/chart/library.contract` |
| `app/modules/paper/` | 紙の割り付け（`app/chart/print.contract`）を PDF、画像、SVG のどれかにして、共有の画面に渡す。`linux` は、紙を SVG にして目で確かめるための代わり |
| `app/modules/pen/` | 編み図に重ねるペンの面。`ios` が本物、`linux` は画面を確かめるための代わり |
| `tools/` | ここ（Linux）で確かめるための道具。アプリには入らない |

## 確かめ方

`app` で実行します。

```sh
exact check ios   # iPad で使えない書き方がないか。chart の assert もここで動く
exact test        # 画面の操作
exact verify      # 行き止まりの画面がないか
```

リポジトリの一番上で実行します。

```sh
python3 tools/unused-uses.py                          # 使っていない名前
node tools/swift-syntax.mjs app/modules/*/ios/*.swift   # Swift の構文だけ
tools/steps.sh                                        # 段の途中の増減と、引き返し編みを、続けて直してみる
python3 tools/steps-random.py 1 40                    # でたらめに直して、注意の案で必ず片づくか
python3 tools/steps-undo.py 1 35                      # 減らした所を戻すと、元の図に戻るか
tools/big.sh 200 201 "Edit.FlipAll"                    # 大きい編み地で、Exact の上限と時間を見る
tools/preview.sh build                                # Linux の窓に映す準備
tools/preview.sh shot /work/1 out.png                 # 画面を撮る
DATA=/tmp/a tools/preview.sh shot /work/1/export out.png "mousemove 1098 83 click 1"   # /tmp/a/amizu-paper に紙が残る
```

`tools/linux-preview.patch` は、Linux 版の Exact に「状態で変わる線」を描かせるための手直しです。確認にだけ使います。

## Mac で確かめること

Exact の複製を隣に置いて、`app` で `exact dev ios` を実行します。Swift の部品が入るので、最初はコンパイルに時間がかかります。

- ビルドが通るか。`Pen.swift`、`Store.swift`、`Paper.swift` は、まだ一度もコンパイルしていません
- SwiftLint と swift-format
- PencilKit の下書き、ペンと指の振り分け、2本指と3本指のタップ
- 「PDFにする」「画像にする」「SVGにする」で共有の画面が出て、紙の見え方が Linux の SVG と同じか
- 直してすぐアプリを離れ、アプリスイッチャーで終わらせてから開き直しても、直した所が残っているか
- 本物の iPad と Apple Pencil での書き味、遅れ、手のひらの誤動作
