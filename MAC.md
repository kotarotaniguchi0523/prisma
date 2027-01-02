# Mac で iPad 版をビルドして確かめる

上から順に進めます。先に [AGENTS.md](AGENTS.md) を読んでください。

**この手順は、まだ Mac で試していません。** Exact の説明を読んで書いたものです。違う所があったら、直してここも書き換えてください。

| 進む所 | 要る物 |
| --- | --- |
| 1 から 5 まで | Apple シリコンの Mac、Xcode、iPad のシミュレータ |
| 6 | 上に加えて、Apple の開発者用の証明書、登録した iPad、Apple Pencil |

1 から 5 までに、署名は要りません。

## 1. そろえる

- [AGENTS.md](AGENTS.md) の「用意する」を済ませる。`prisma` と `exact` のフォルダーを並べ、固定した版の `exact` を入れる
- Xcode。iPadOS のシミュレータも入れる。`xcrun simctl list devices available` に iPad が出るか見る
- Xcode の版。`xcodebuild -version` で見て、[docs/handover.md](docs/handover.md) の表に書く。Exact の説明は、Xcode 27.1 より新しい版を前提にしている
- Rust の iOS 用の部品。Exact のフォルダーの中で入れる

```sh
cd exact
rustup target add aarch64-apple-ios-sim
exact setup --check    # ios ready と出る
```

  Xcode があるのに `ios unavailable` と出たら、使う Xcode が選ばれていません。`sudo xcode-select -s /Applications/Xcode.app` で選びます。Xcode を初めて開く時の利用規約への同意は、Mac の持ち主が行います。

- 点検の道具。[Homebrew](https://brew.sh) で入れる。画面に線を引く [AXe](https://github.com/cameroncooke/AXe) も使う

```sh
brew install swiftlint cameroncooke/axe/axe
```

`swift format` は、Xcode 16 からの Xcode に入っています。

## 2. Linux と同じ確認をする

リポジトリの一番上で、`tools/check.sh` を実行します。ここで落ちたら、先に Exact の版を疑います。

## 3. ビルドする

まず、アプリを載せる土台を Exact のフォルダーで作ります。何分もかかりますが、作るのは1回だけです。Exact の版を変えたら、`app` で `exact close` を実行し、`exact` を入れ直してから、この土台を作り直します。6 の `ios-host-device` も同じです。

```sh
cd exact
cargo run --locked --release -p exact-apple-tool -- pack-dev-sim ../ios-host-simulator
```

次に、`prisma/app` でアプリをビルドします。Swift の3つのファイルは、まだ一度もコンパイルしていません。エラーがなくなるまで、直してはこれをくり返します。つまずきそうな所は [docs/handover.md](docs/handover.md) にあります。

```sh
exact build ios --sdk simulator --host-pack ../../ios-host-simulator
```

通ったら、iPad のシミュレータで開きます。このアプリは iPad 専用なので、iPad を名前で選びます。選ばないと、iPhone が使われることがあります。

```sh
exact dev ios --sim "iPad Pro 13-inch (M4)"   # 名前は simctl の一覧にある物にする
```

直すたびに作り直して、開き直してくれます。`l` で記録、`q` で終わりです。

`exact dev` を使わずに開く時は、上でビルドした物を入れます。

```sh
xcrun simctl boot <UDID>; open -a Simulator
xcrun simctl install <UDID> .exact/build/ios/simulator/<出てきた名前>.app
xcrun simctl launch <UDID> jp.tamat.tsukurime
```

## 4. Swift を点検する

コンパイルが通ってから、`prisma/app` で実行します。

```sh
swiftlint lint modules
swift format lint --recursive modules
```

`.swift-format` は、行の長さを SwiftLint と同じ120文字に合わせてあります。指摘は、規則をゆるめずに、コードを直して無くします。

## 5. シミュレータで動かして確かめる

`exact dev ios` で開いたまま、`axe` で触ります。アプリを `xcrun simctl terminate` で終わらせる時は、`running` を含む行に出る ID を使います。`exact dev ios` が入れるアプリの ID は、`app.json` の物と違うからです。`exact open ios` と `exact press ios` は、自分の Swift を持つアプリでは使えません。`axe` の座標は画面の点で、画像の画素ではありません。

```sh
axe list-simulators
axe describe-ui --udid <UDID>            # 部品の名前と場所
axe screenshot --udid <UDID> --output list.png
axe tap -x 600 -y 400 --udid <UDID>
axe draw 600,400 800,400 --udid <UDID>   # 線を1本引く
axe tap -x 600 -y 400 --touches 2 --udid <UDID>
xcrun simctl ui <UDID> appearance dark    # 暗い画面。戻す時は light
axe gesture pinch -x 600 -y 400 --radius 60 --scale 2 --udid <UDID>
```

`axe` の書き方が違ったら、`axe --help` で確かめてください。

1. **画面：** 一覧、編集、設定、書き出しを、明るい画面、暗い画面、縦向きで撮り、`docs/screenshots/` と比べる
2. **ペンの線：** シミュレータでは、指の線もペンとして扱う。記号を選んでなぞり、通ったマスに記号が入るか。記号の全部を開いて下書きを選び、PencilKit の線が残るか
3. **2本指：** 軽くたたくと取り消せるか。広げると拡大し、図が指の下からずれないか。手で行う時は、Option キーを押しながらマウスを使う
4. **保存：** 1目直してすぐホームに戻り、アプリを終わらせてから開き直しても、直した所が残っているか
5. **キーボード：** Command と +、-、0 で大きさが変わるか。Command+Z で取り消し、Shift+Command+Z でやり直せるか。文字を打っている間は、打った文字だけが戻るか
6. **重ねる画面：** 「新しい作品」と「設定」がシートで開き、下へ払っても閉じるか。閉じた後、図が前と同じ所のままか。新しい作品を作ると、シートが閉じて、編集画面が編み始めの右下から見えるか
7. **書き出し：** PDF、PNG、SVG を選んで右上の印を押すと、共有の画面が出るか。紙の中身が `docs/screenshots/PDFの1枚.png` と同じか
8. **図の上の操作：** ペン（シミュレータでは指）を置いて0.5秒待ってから引くと囲めるか。囲んだ中から引くと動き、左上の丸から引くとくり返すか。絵のボタンに長く触れると、名前が少しの間出るか
9. **読み上げ：** VoiceOver か Accessibility Inspector で、絵のボタンの名前が読めるか。見えない所に置いた「広げる」「縮める」にも届くか
10. **大きい文字：** iPad の設定で文字を大きくしても、上と下の台がはみ出さないか
11. **速さ：** 100目100段の図で、1目描くのと左右反転が止まらずに終わるか
12. **かぎ針：** 見本の「丸いモチーフ」を開き、いちばん外の目に触れると、1周の12か所に目が入るか。目の上で待つと1周の同じ目が選ばれ、台の記号に触れると入れ替わるか。`docs/screenshots/` の「かぎ針」で始まる写真と比べる
13. **タティング：** 見本の「ドイリー」を開き、線に触れると、1周の全部にピコが付くか。リングの上で待つと選べて、先の丸を引くと形が変わるか。白紙の円の図では、閉じた線がリング、開いた線がチェインになるか。`docs/screenshots/` の「タティング」で始まる写真と比べる
14. **台の下を通る紙：** 図を拡大して動かした時、上と下の台の後ろに紙が透けたり、台の色が消えたりしないか。Linux 版では、動かした紙の下に台の地の色が隠れることがある

## 6. 本物の iPad で確かめる

ここからは、自分の Apple の開発者用の証明書と、iPad を登録したプロファイルが要ります。`exact` は、どちらも作りません。証明書を選ぶのと、iPad を登録するのは、持ち主が行います。

```sh
(cd ../../exact && rustup target add aarch64-apple-ios && cargo run --locked --release -p exact-apple-tool -- pack-dev-device ../ios-host-device)
exact build ios --sdk device --host-pack ../../ios-host-device --sign-identity <証明書の指紋> --provisioning-profile <プロファイルの場所>
```

証明書の指紋は、`security find-identity -v -p codesigning` で分かります。

アプリの ID は `app/app.json` の `app.id` です。プロファイルの ID と合わない時は、`--bundle-id` で渡します。

直しながら確かめる時は、次の1行だけで、ビルドして iPad に入れ、保存するたびに直しを送れます。iPad を Xcode とつなぎ、デベロッパモードを入れ、Mac と同じネットワークに置きます。Swift か `app.json` を直したら、`r` を押すと作り直します。ID は `app.json` の物を使うので、`--bundle-id` は付けません。Exact の説明では、この方法は署名した iPhone でまだ確かめられていません。

```sh
exact dev ios --phone --device <UDID> --sign-identity <証明書の指紋> --provisioning-profile <プロファイルの場所>
```

うまくいかない時は、上の `exact build ios` でビルドした物を手で入れます。できたアプリは `.exact/build/ios/device-signed/` にあります。これを、Xcode の Devices and Simulators の画面から iPad に入れます。Exact の説明では、この入れ方はまだ実機で確かめられていません。

- 指では描けず、ペンだけで描けるか
- 2本指のタップで取り消し、3本指のタップでやり直せるか（シミュレータでは、指を2本までしか出せない）
- 書き味と遅れ。100目100段の図でも引っかからないか
- 下書きの線に、筆圧と傾きが出るか
- 手のひらを置いた時の誤動作
- 編集画面の下の端から線を引き始めても、ホームに戻らずに描けるか。もう1度払うと、ホームに戻るか
- ペンを近づけた時に、置かれる記号の見本が出るか
- ペンの軸を2回たたいた時と握った時に、ペン先のまわりに記号が出て、押せるか。画面の端でもはみ出さないか
- 記号を持ったまま、ペンを置いて少し待って引くと囲めるか。待つ長さが、長すぎたり短すぎたりしないか
- 端の形の数字を足した後、減らす段からペンで上下になぞると、その段がずれるか
- 2本指で拡大した時、図が指の下からずれないか

## 7. 終わったら

確かめた結果を [docs/handover.md](docs/handover.md) の表に書き足し、違っていた手順をここで直します。
