# つくりめ：作業する人とエージェントへ

このリポジトリだけを見て作業を始められるように書いてあります。最初にここを読み、次に [docs/handover.md](docs/handover.md) を読んでください。Mac でのビルドは [MAC.md](MAC.md) です。

## 何を作っているか

「つくりめ」は、iPad と Apple Pencil で編み図を描くアプリです。使うのは iPad の中だけで、サーバー、アカウント、クラウドはありません。App Store に出す予定もまだありません。使う人は1人です。

棒針、かぎ針、タティングレースの3つの図を描けます。

## いまどこまでできているか

- 棒針の図と、かぎ針とタティングの図（円と平ら）を描く、直す、保存する、書き出すまでが、Linux 版で動きます。
- 3つの編み方のどれも、作品を1つ、始めから書き出しまで描き切るテストがあります。
- **iPad 版は、まだ一度もビルドしていません。** `app/modules/*/ios/*.swift` は構文だけを確かめました。

次にすることは、Mac で iPad 版をビルドして動かすことです。

## 変えてはいけない決まり

作者が決めたことです。変えたほうがよいと思ったら、直さずに提案してください。

1. **土台は [Exact](https://github.com/expo/exact)。** 画面も編み地の計算も、Exact の言語 Contract（`*.contract`）で書きます。TypeScript は使いません。全部を Swift で書き直しもしません。
2. **Swift を書くのは、Contract でできない所だけ。** ペン（PencilKit）、ファイルの保存、PDF などのファイル作りと、Contract では重すぎる描画です。
3. **設計の元は、[Souther](https://github.com/souther-lang/souther) で書いてコンパイルを通したモデル（`docs/model/`）。** 仕様を変える時は、先にモデルを直します。Souther は設計の道具で、アプリには入れず、アプリの中でも動かしません。
4. **決まっていないことは、決まっていないと書く。** 推測で埋めません。全部の一覧は `docs/model/app-state/figures/decisions.mjs` にあり、モデルのどのファイルの未定かも書いてあります。
   **アプリは、未定の所を [docs/design-doc.md](docs/design-doc.md) の仮の答えで作っています。** その所だけは、モデルとアプリの動きが違っていて正しいので、直さないでください。コードには `仮決め50` のように番号が書いてあります。
5. **ペンで描き、指で図を動かす。** 指では図に描けません。図の外のボタンは、指でも押せます。
6. **編み図はマス目の表ではない。** 目と、下の段へのつながりを持ちます。マスの位置は、そこから計算します。
7. **棒針、かぎ針の「目」と、タティングの「リングとチェイン」は、別のデータ。** 共通にするのは、ペンと指、取り消し、保存、書き出しだけです。
8. **目数が合わなくても、入力を止めない。** 知らせるだけにします。
9. **ほかの人の図案、本や記事の文と図を入れない。** このリポジトリは公開です。実例は自分で考えて作ります。

細かい規則は [docs/rules.md](docs/rules.md) にあります。

## 何がどこにあるか

| 場所 | 役目 |
| --- | --- |
| `app/app.contract` | 入口。画面の行き来、作品の状態、保存と計算を進める拍 |
| `app/chart/` | 棒針の編み地の計算と、3つの編み方で使う作品、保存、書き出し。画面を知らない。順番は表の下 |
| `app/crochet/` | かぎ針の編み地の計算。画面を知らない |
| `app/tatting/` | タティングの図の計算。画面を知らない |
| `app/screens/` | 一覧、編集、新しい作品と図、設定、書き出し |
| `app/ui/` | 編み図の紙、記号の一覧、下の欄などの部品。ペンの線（`pen`）、書き出しの進み（`printer`）、長く触れた名前（`voice`）は、`store` で持つ |
| `app/modules/` | Swift で書く所。`pen`、`store`、`paper` の3つ。`ios` が本物、`linux` は確認用の代わり |
| `app/*.test.contract` | 操作のテスト |
| `tools/` | 確かめる道具。アプリには入らない |
| `docs/model/` | 設計の元（Souther）。`domain` が編み図、`app-state` が画面と操作 |
| `docs/` | 規則、仕様書、デザインドック、引き継ぎ |

`app/chart/` の中は、次の順に積み重なっています。上の段のファイルは、下の段のファイルを使いません。

1. **つながり：** `symbol`（記号辞書）、`fabric`（目と段）、`shape`（段の幅と端の形）
2. **配置と反転：** `placement`（マスの位置）、`mirror`（左右反転）
3. **線と直し：** `draw`（線）、`edit`（1段ずつ直す）
4. **作品：** `work`（図と取り消し）、`remedy`（注意の直し方）、`preview`（置く前の見本）
5. **外へ出す：** `saved`（保存の書き方）、`library`（読み書きの手順）、`print`（紙の割り付け）

`samples` は見本と、計算の `assert` です。

`app/crochet/` も同じように積み重なっています。`symbol`（記号とすくう所）、`fabric`（目と段、位置）、`settle`（直した段から上を求め直す）、`draw`（線）、`edit`（直し）、`touch`（ペン先が指す所）、`preview`（なぞった線が何をするか、置く前の見本）、`words`（文章と注意）、`saved`（保存の書き方）、`print`（紙）、`gallery`（見本の作品）の順です。

`app/tatting/` は、`lace`（リングとチェイン、周、曲線）、`touch`（ペン先が指す所）、`edit`（直し）、`draw`（線と紙）、`preview`（なぞった線が何をするか）、`words`（文章と注意）、`saved`（保存の書き方）、`print`（紙）、`gallery`（見本の作品）の順です。`samples` は、計算の `assert` です。目も段も持たないので、`app/chart/` から使うのは、点と線の計算（`line`）、紙、作品の持ち方だけです。

マス目のない図は、`app/chart/board.contract` の `Board` が、開いている間の形と取り消しを持ちます。棒針の図は `work.contract` の `Canvas` です。

Souther の名前（日本語）と Contract の名前（英語）の対応は、`app/chart/symbol.contract` の表と、各ファイルの初めのコメントにあります。

## 用意する

Exact は毎日変わるので、版を固定しています。**固定した版は、この下のコミットだけです。** ほかの文書には書きません。

要る物は、Git、[rustup](https://rustup.rs)、[Bun](https://bun.sh) 1.4.5 以上、C のコンパイラです。確かめる道具は、Python 3 も使います。Rust の版は、Exact の `rust-toolchain.toml` が選びます。仕様を変える時は、設計のモデルのために Java 25 と Souther も要ります（[docs/model/README.md](docs/model/README.md)）。

```sh
git clone https://github.com/kotarotaniguchi0523/prisma.git
git clone https://github.com/expo/exact.git
cd exact
git checkout cf8e99232431a55160dbf979c40b5b1314b556b1
bun install --frozen-lockfile
cargo install --locked --path cli   # 何分もかかる
exact setup --check
```

`exact` は、作る時にこの Exact のフォルダーを使います。消さないでください。前に別の版の `exact` を使っていたら、`app` で `exact close` を実行してから始めます。

## 確かめる

直すたびに、リポジトリの一番上で実行します。Mac でも Linux でも動きます。

```sh
tools/check.sh
```

書き方、使っていない名前、`exact check ios`（iPad で使えない書き方と、編み地の計算の `assert`）、操作のテスト（`app/*.test.contract`）を確かめます。`exact check ios` の `lower-termination-bound` の注意は、残っていてかまいません。

編み地の計算（`app/chart/`）を直した時は、次も実行します。

| コマンド | 確かめること |
| --- | --- |
| `tools/steps.sh` | 段の途中の増減と、引き返し編みを続けて直す |
| `python3 tools/steps-random.py 1 40` | でたらめに直しても、注意の案で必ず片づく |
| `python3 tools/steps-undo.py 1 35` | 減らした所を戻すと、元の図に戻る |
| `python3 tools/steps-blocks.py 1 25` | 囲む直し、くり返し、段の出し入れをでたらめに続けても、別の計算と同じ図になる。取り消しと開き直しも見る |
| `KINDS=plain tools/big.sh 100 100 Edit.FlipAll` | 大きい図で、Exact の上限と時間を見る。`refused` で終わった行がなく、やり直しが0回なら大丈夫 |
| `tools/big-app.sh` | 3つの編み方の大きい図で、開く、残す、一覧に並べる、ペンでなぞる、直す、反転する、書き出すを、画面の操作ごと確かめる。2分ほどかかる。全部「大丈夫」なら終わり |

ほかにも、時々使う物があります。

- **`exact verify`（`app` で実行）：** 画面を全部たどって行き止まりを探します。5分ほどかかります。`false` の行がなければ大丈夫です。自作の部品と、長さの上限がないリストは調べきれないので、`unknown` の行が2つ残り、終了コードは1になります。
- **`tools/model.sh`：** 設計のモデルをコンパイルします。Java 25 と Souther が要ります。[docs/model/README.md](docs/model/README.md) を見てください。
- **`node tools/swift-syntax.mjs app/modules/*/ios/*.swift`：** Mac がない時に、Swift の構文だけを見ます。先に `npm install --prefix /tmp/swift-parsers tree-sitter tree-sitter-swift` で部品を入れます。

画面を Linux で撮る方法は [docs/linux-preview.md](docs/linux-preview.md) にあります。

## 直す時の決まり

- 不具合は、先に失敗するテストを書いてから直します。計算なら `app/chart/samples.contract` などの `assert`、続けて直す計算なら `tools/steps/app.test.contract`、操作なら `app/app.test.contract`、ペンなら `app/pen.test.contract`、かぎ針なら `app/crochet.test.contract`、タティングなら `app/tatting.test.contract` に書きます。
- クラスより関数で書きます。Swift のクラスは、Exact と UIKit が求める所だけに置き、計算はその下の関数に分けます。
- 点検の規則（SwiftLint、swift-format、`exact check`）はゆるめません。コードを直して指摘を無くします。
- 直した後は、レビューと整理を、軽微な指摘だけになるまでくり返します。
- コメントと画面の文は日本語です。コメントには、理由だけを短く書きます。
- `main` は、いつもこの文書どおりに動く状態にします。作りかけは入れません。

### 直したら、一緒に合わせる文書

| 直した所 | 合わせる文書 |
| --- | --- |
| 編み地の規則、道具の動き | `docs/model/`（先に直してコンパイル）、`docs/spec.md` |
| 画面の置き方、色、ペンの反応 | `docs/design-doc.md`、`docs/screenshots/` |
| 仮の答えが本当に決まった | 下の「仮の答えが決まったら」 |
| Swift、Mac の手順、残っている不具合 | `MAC.md`、`docs/handover.md` |
| 規則 | `docs/rules.md`。変えるのは作者だけ |
| 設計のモデル | `docs/figures/`（作り方は `docs/model/app-state/README.md`） |
| Exact の版 | この文書の「用意する」、`docs/handover.md` の Exact の不具合、`tools/preview.sh` の書き換え |

### 仮の答えが決まったら

番号を N とします。番号は使い回しません。

1. `docs/model/app-state/figures/decisions.mjs` で N を探し、`at` と `key` からモデルの場所を知る。
2. モデルの「未定」のコメントを消し、決まった答えを普通の型、behavior、実例で書く。コンパイルする。
3. `decisions.mjs` から N を消す。
4. `docs/spec.md` の一覧から N を消し、「決まったこと」と、欠けた番号の文に足す。`docs/design-doc.md` も、表から消して「決まっていること」へ移す。
5. `grep -rnE "仮決め([0-9]+、)*N([^0-9]|$)" app` で見つかるコードを、決まった答えに合わせてテストを足し、コメントの番号を消す。`docs/handover.md` に同じことが書いてあれば直す。
6. Linux で図を作り直す。モデルの未定と `decisions.mjs` の過不足は、図を作る時にだけ調べられる。

## Contract で書く時の落とし穴

知らないと時間を失う所です。言語の説明は、Exact のフォルダーの `docs/site/pages/contract.md` と `contract-grammar.md` にあります。

- **1回の計算でたどれるリストは、65,536回まで。** 図の全体を1回で計算すると止まります。どの関数も、1段か、その上下の段だけを見るように書きます。長い計算は `app.contract` の拍（`beats`、`workSteps`）で少しずつ進め、上限に当たったら量を半分にしてやり直します。画面の1か所が上限を超えると、その時のアクションも丸ごと無かったことになります。一覧の絵が描けないだけで、作品が保存されなくなりました。画面の中の計算も、`tools/big-app.sh` で確かめます。
- **関数は自分を呼べず、`fold` もない。** `map`、`filter`、`sum`、`slice` で書きます。
- **アクションの中で読む値は、いつもアクションの前の値。** 書いたばかりの値が要る時は `let next = …` に取ります。
- **名前に日本語が使えない。** 識別子は英語（US の用語）、JIS の呼び名は文字列で持ちます。
- **ペンの線 `trail` を編集画面で読むのは、それだけを入れた箱の中だけ。** ほかの所で読むと、ペンが動くたびに図の全体を描き直します。選んだ記号や、記号の全部を開いているかも、同じ理由で `app.contract` に置いています。編集画面の `state` を変えると、大きい図では描き直しに時間がかかります。
- **1つの式は、組み立てた後に32,768歩まで。** 部品や関数を深く入れ子にすると `lower-fn-size` で断られます。線は並びのデータで持ち、文字にするのは最後の1回だけにします。
- **`svg` の中の `if` は、Linux 版が断ることがある。** 出さない線は、`d` を空にします。
- **部品が受ける色は、ありうる色を型に書く。** `color: enum<"ink", "chosen">` のように書きます。`string` で受けると、iPad 版が `no paint reader` と断ることがあります。`for` で並べる線の色は、並べる部品の中で決めます。
- **1つの `path` に描ける線は、16,384本まで。** 動かす `M` も1本と数えます。超えると、その `path` が全部消えます（文字では 512KB まで）。長くなる線は、`chart/line.contract` の `inkParts` で分けて描きます。点線は、線の切れめが1,000を超えると、ふつうの線に変わります。
- **ほかの値と関わりの薄いまとまりは、`store` に分ける。** 中の値を書けるのは、その `store` の `action` だけです。`action` の中で `store` の `action` を呼んだ後に、その値を読むと断られます。
- **かぎ針の位置と注意は、段に覚えておく。** 図の全部から毎回求めると、大きい図で上限を超えます。書くのは `settle.contract` だけです。
- **`persist` に作品を入れない。** 1つの値は 256KB までで、超えると残りません。作品は `local/store` のファイルに残します。
