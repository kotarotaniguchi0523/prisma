# Mac で「つくりめ」の iPad 版を動かす手順

Mac の Claude Code が、上から順に行うための手順です。ここまでの確認はどれも Linux で行ったもので、この手順はまだ Mac で試していません。うまくいかない所が出たら、その場で直してここも書き換えます。

## 1. そろえる

- Xcode（iPad のシミュレータを含む）、Git、[Rust](https://rustup.rs)、[Bun](https://bun.sh)、Homebrew
- `brew install swiftlint cameroncooke/axe/axe`。swift-format は Xcode 16 以降に入っているので `swift format` で使う

## 2. Exact を入れる

Exact は毎日変わるので、Linux で確かめたのと同じ版に合わせます。

```sh
git clone https://github.com/expo/exact.git
cd exact
git checkout f5210e1160879730fafbbaaac0b2017db17eb9ec
bun install --frozen-lockfile
cargo install --locked --path cli
rustup target add aarch64-apple-ios-sim aarch64-apple-ios
exact setup --check
cd ..
```

`tools/linux-preview.patch` は Linux の画面を撮るためのものです。Mac では当てません。

## 3. アプリを取ってきて、先に Linux と同じ確認をする

Exact と同じフォルダーに並べます。

```sh
git clone https://github.com/kotarotaniguchi0523/prisma.git
cd prisma/app
exact check ios   # 通る
exact test                     # 30本、失敗 0
exact test pen.test.contract   # ペン。14本、失敗 0
```

ここで落ちたら、Exact の版の違いを先に疑います。

## 4. ビルドする

```sh
exact build ios --sdk simulator --json
```

`Pen.swift`、`Store.swift`、`Paper.swift` は、まだ一度もコンパイルしていません。まずエラーがなくなるまで直します。通ったら、iPad のシミュレータで開きます。

```sh
exact dev ios --pick
```

## 5. Swift を点検する

SwiftLint は、コンパイルが通ってから使います。

```sh
swiftlint lint modules
swift format lint --recursive modules
```

行の長さは、`.swift-format` で SwiftLint と同じ120文字に合わせてあります。指摘は規則をゆるめず、コードを直して無くします。

## 6. シミュレータで動かして確かめる

ボタンや段は `exact press ios <testId>`、線や座標での操作は `axe` で行います。`axe` の座標は画面の点で、画像の画素ではありません。

```sh
exact open ios / --live
axe list-simulators
axe screenshot --udid <UDID> --output list.png
axe draw 600,400 800,400 --udid <UDID>   # 線を1本引く
```

1. **画面：** 一覧、編集、設定、書き出しを、明るい画面、暗い画面、縦向きで撮り、デザインドックの写真と比べる
2. **ペンの線：** シミュレータでは、指の線もペンとして扱う。記号を選んでなぞり、通ったマスに記号が入るか。「下書き」で PencilKit の線が残るか
3. **2本指と3本指のタップ：** 取り消しと、やり直し
4. **保存：** 1目直してすぐホームに戻り、アプリを終わらせてから開き直しても、直した所が残っているか
5. **キーボード：** Command と + 、- 、0 で大きさが変わるか。Command+Z で取り消せるか。iPadOS 26 からは、決まった「編集」のメニューが先に受けて、アプリに届かないかもしれない。その時は `Pen.swift` で `undo:` と `redo:` を受ける
6. **書き出し：** 「PDFにする」「画像にする」「SVGにする」で共有の画面が出るか。紙の中身が `PDFの1枚.png` と同じか
7. **速さ：** 100目100段の図で、1目描くのと左右反転が止まらずに終わるか

## 7. 本物の iPad で確かめる

ここからは、自分の Apple の開発者用の証明書と、iPad を登録したプロファイルが要ります。`exact` は、どちらも作りません。

```sh
exact build ios --sdk device --sign-identity <証明書の指紋> --provisioning-profile <プロファイルの場所>
```

できたアプリは、Xcode の Devices and Simulators の画面から iPad に入れます。Exact の説明では、この入れ方はまだ実機で確かめられていません。

- 書き味と遅れ
- 手のひらを置いた時の誤動作
- ペンを近づけた時に、置かれる記号の見本が出るか。Linux 版では、線だけが変わっても描き直されなかった所なので、必ず見る
- ペンの軸を2回たたいた時と握った時に、ペン先のまわりに記号が8つ出て、押せるか。画面の端でもはみ出さないか
- 「端」で数字を足した後、減らす段からペンで上下になぞると、その段がずれるか
- 指では描けず、ペンだけで描けるか
